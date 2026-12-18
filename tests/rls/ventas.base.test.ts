import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearClienteSinSesion } from '../../src/lib/supabase/sin-sesion';
import { clienteSecretoDePruebas } from '../clientes';
import type { RolDePrueba } from '../cuentas';
import { asegurarLocalB, idDelLocalPrincipal } from '../locales';
import { clienteComo } from '../sesiones';
import { borrarVentas, idDeCanal, sembrarVenta, ventaDe } from '../ventas-de-prueba';

const TABLAS = ['ventas', 'renglones_de_venta', 'pagos_de_venta', 'canales_de_venta'] as const;
const DEL_LOCAL = ['admin', 'encargado', 'caja'] as const;
const SIN_PERMISO: RolDePrueba[] = ['invitado', 'desactivado'];
// Cobradas hace mucho: quien trabaja en el local las ve igual que las de hoy (pedido 231).
const HACE_MUCHO = { fecha: '2026-10-05', cerradaEn: '2026-10-05T15:00:00Z' };
const sembradas: string[] = [];
let delLocal: { id: string };
let deOtroLocal: { id: string };

/** Un renglón y un pago para esa venta: alcanza para probar quién los ve. */
async function conRenglonYPago(venta: string, otroLocal = false) {
  const secreto = clienteSecretoDePruebas();
  const local = await (otroLocal ? asegurarLocalB(secreto) : idDelLocalPrincipal(secreto));
  const fila = { local_id: local, venta_id: venta };
  const precio = { precio_unitario_centavos: 100000, subtotal_centavos: 100000 };
  const respuestas = await Promise.all([
    secreto
      .from('renglones_de_venta')
      .insert({ ...fila, descripcion: 'Medialuna', cantidad: 1, ...precio }),
    secreto.from('pagos_de_venta').insert({ ...fila, medio: 'efectivo', monto_centavos: 100000 }),
  ]);
  for (const { error } of respuestas) if (error) throw new Error(error.message);
}

beforeAll(async () => {
  delLocal = await sembrarVenta(HACE_MUCHO);
  deOtroLocal = await sembrarVenta({ ...HACE_MUCHO, otroLocal: true });
  sembradas.push(delLocal.id, deOtroLocal.id);
  await conRenglonYPago(delLocal.id);
  await conRenglonYPago(deOtroLocal.id, true);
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
  it.each(DEL_LOCAL)('%s ve las ventas y los tipos de su local, no los de otro', async (rol) => {
    expect(await idsQueVe(rol, 'ventas', [delLocal.id, deOtroLocal.id])).toEqual([delLocal.id]);
    const tipos = await idsQueVe(rol, 'canales_de_venta');
    expect(tipos).toContain(await idDeCanal('Local'));
    expect(tipos).not.toContain(await idDeCanal('Local', true));
  });

  it.each(DEL_LOCAL)('%s ve sus renglones y sus pagos, no los de otro local', async (rol) => {
    const cliente = await clienteComo(rol);
    for (const tabla of ['renglones_de_venta', 'pagos_de_venta'] as const) {
      const { data, error } = await cliente
        .from(tabla)
        .select('venta_id')
        .in('venta_id', [delLocal.id, deOtroLocal.id]);
      expect(error).toBeNull();
      expect(data, tabla).toEqual([{ venta_id: delLocal.id }]);
    }
  });

  // El costo de lo vendido es de los reportes, que son solo del admin: no se lee directo.
  it.each(DEL_LOCAL)('%s no lee de la venta cuánto costó cada cosa', async (rol) => {
    const { data, error } = await (
      await clienteComo(rol)
    )
      .from('renglones_de_venta')
      .select('costo_unitario_centavos')
      .eq('venta_id', delLocal.id);
    expect(error?.code).toBe('42501');
    expect(data).toBeNull();
  });

  it('el admin de otro local ve la suya y no la de este', async () => {
    const ids = await idsQueVe('adminOtroLocal', 'ventas', [delLocal.id, deOtroLocal.id]);
    expect(ids).toEqual([deOtroLocal.id]);
  });

  it.each(SIN_PERMISO)('%s no ve nada', async (rol) => {
    for (const tabla of TABLAS) expect(await idsQueVe(rol, tabla), tabla).toEqual([]);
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

  // Anular pasa por ventas_anular, que controla quién puede y hasta cuándo (pedido 231).
  it.each([...DEL_LOCAL, ...SIN_PERMISO, 'adminOtroLocal'] as RolDePrueba[])(
    '%s no anula una venta directo',
    async (rol) => {
      const { error } = await (
        await clienteComo(rol)
      )
        .from('ventas')
        .update({ anulado: true, motivo_anulacion: 'x' })
        .eq('id', delLocal.id);
      expect(error?.code).toBe('42501');
      expect((await ventaDe(delLocal.id)).anulado).toBe(false);
    },
  );
});
