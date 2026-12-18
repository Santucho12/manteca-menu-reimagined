import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearClienteSinSesion } from '../../src/lib/supabase/sin-sesion';
import type { RolDePrueba } from '../cuentas';
import { clienteComo } from '../sesiones';
import { borrarVentas, sembrarVenta, ventaDe } from '../ventas-de-prueba';

const TABLAS = ['ventas', 'renglones_de_venta', 'pagos_de_venta', 'canales_de_venta'] as const;
const SIN_PERMISO: RolDePrueba[] = ['invitado', 'desactivado'];
// Cobradas hace mucho: Caja ve solo las de los últimos 30 minutos (pedido 102).
const HACE_MUCHO = { fecha: '2026-10-05', cerradaEn: '2026-10-05T15:00:00Z' };
const sembradas: string[] = [];
let delLocal: { id: string };
let deOtroLocal: { id: string };

beforeAll(async () => {
  delLocal = await sembrarVenta(HACE_MUCHO);
  deOtroLocal = await sembrarVenta({ ...HACE_MUCHO, otroLocal: true });
  sembradas.push(delLocal.id, deOtroLocal.id);
});

afterAll(() => borrarVentas(sembradas));

// Con `solo` se piden esos ids: la lista entera topea en 1000 filas y la base de pruebas tiene mas.
async function idsQueVe(rol: RolDePrueba, tabla: (typeof TABLAS)[number], solo?: string[]) {
  const consulta = (await clienteComo(rol)).from(tabla).select('id');
  const { data, error } = await (solo ? consulta.in('id', solo) : consulta);
  expect(error).toBeNull();
  return (data ?? []).map((fila) => fila.id);
}

describe('RLS de ventas: lectura', () => {
  it.each(['admin', 'encargado'] as const)(
    'el %s ve las ventas y los canales de su local, no los de otro',
    async (rol) => {
      const ids = await idsQueVe(rol, 'ventas', [delLocal.id, deOtroLocal.id]);
      expect(ids).toContain(delLocal.id);
      expect(ids).not.toContain(deOtroLocal.id);
      expect((await idsQueVe(rol, 'canales_de_venta')).length).toBeGreaterThanOrEqual(4);
    },
  );

  it.each(SIN_PERMISO)('%s no ve nada', async (rol) => {
    for (const tabla of TABLAS) expect(await idsQueVe(rol, tabla), tabla).toEqual([]);
  });

  // Caja ve las ventas de los últimos 30 minutos de su local; la lista entera no sirve, porque
  // cualquier venta recién cobrada en la base de pruebas entra en esa media hora.
  it('caja no ve las ventas de hace más de media hora ni los tipos de venta', async () => {
    expect(await idsQueVe('caja', 'ventas', [delLocal.id, deOtroLocal.id])).toEqual([]);
    expect(await idsQueVe('caja', 'canales_de_venta')).toEqual([]);
  });

  it('caja ve la venta recién cobrada de su local, no la de otro local', async () => {
    const ahora = { fecha: '2026-10-05', cerradaEn: new Date().toISOString() };
    const propia = await sembrarVenta(ahora);
    const ajena = await sembrarVenta({ ...ahora, otroLocal: true });
    sembradas.push(propia.id, ajena.id);
    expect(await idsQueVe('caja', 'ventas', [propia.id, ajena.id])).toEqual([propia.id]);
  });

  it('el visitante no puede leer', async () => {
    for (const tabla of TABLAS) {
      const { error } = await crearClienteSinSesion().from(tabla).select('id');
      expect(error?.code, tabla).toBe('42501');
    }
  });
});

describe('RLS de ventas: escritura', () => {
  it('nadie inserta una venta directo: se guarda con la funcion', async () => {
    const { error } = await (
      await clienteComo('admin')
    )
      .from('ventas')
      .insert({ fecha: '2026-10-01', total_centavos: 1 } as never);
    expect(error?.code).toBe('42501');
  });

  it('nadie borra una venta', async () => {
    const { error } = await (
      await clienteComo('admin')
    )
      .from('ventas')
      .delete()
      .eq('id', delLocal.id);
    expect(error?.code).toBe('42501');
  });

  it.each([...SIN_PERMISO, 'encargado', 'adminOtroLocal'] as RolDePrueba[])(
    '%s no anula una venta de este local',
    async (rol) => {
      await (
        await clienteComo(rol)
      )
        .from('ventas')
        .update({ anulado: true, motivo_anulacion: 'x' })
        .eq('id', delLocal.id);
      expect((await ventaDe(delLocal.id)).anulado).toBe(false);
    },
  );
});
