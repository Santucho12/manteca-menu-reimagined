import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { guardarMargenes } from '../../src/lib/costos/escritura';
import { crearClienteSinSesion } from '../../src/lib/supabase/sin-sesion';
import { SiembraDeCostos, sembrarAgregado, sembrarUnidades } from '../costos-de-prueba';
import { clienteSecretoDePruebas } from '../clientes';
import type { RolDePrueba } from '../cuentas';
import { idDelLocalPrincipal } from '../locales';
import { clienteComo } from '../sesiones';

const SIN_PERMISO: RolDePrueba[] = ['invitado', 'caja', 'desactivado', 'adminOtroLocal'];
// El packaging y los recargos son ajustes del sistema: solo el admin (pedido 231).
const SIN_AJUSTES: RolDePrueba[] = [...SIN_PERMISO, 'encargado'];
const TABLAS = [
  'recetas',
  'renglones_de_receta',
  'costos_de_presentacion',
  'configuracion_de_costos',
] as const;
const siembra = new SiembraDeCostos();
let productoId: string;
let insumoId: string;
let unidadId: string;
let docenaId: string;

beforeAll(async () => {
  const { categoria, producto } = await siembra.menu();
  productoId = producto.id;
  unidadId = categoria.presentaciones[0]!.id;
  docenaId = categoria.presentaciones[1]!.id;
  insumoId = (await siembra.insumo(1_000)).id;
  await sembrarUnidades(categoria, 0, 1);
  await sembrarAgregado(categoria, 1, 500);
  const { error } = await (
    await clienteComo('admin')
  ).rpc('recetas_guardar', {
    datos: { producto_id: producto.id, renglones: [{ insumo_id: insumoId, cantidad: 2 }] },
  });
  if (error) throw new Error(error.message);
});

afterAll(async () => {
  await siembra.borrar();
  const secreto = clienteSecretoDePruebas();
  await secreto
    .from('configuracion_de_costos')
    .delete()
    .eq('local_id', await idDelLocalPrincipal(secreto));
});

describe('RLS de costos', () => {
  it.each(['admin', 'encargado'] as const)(
    'el %s ve la receta y el costo de su local',
    async (rol) => {
      const admin = await clienteComo(rol);
      const { data } = await admin
        .from('recetas')
        .select('producto_id')
        .eq('producto_id', productoId);
      expect(data).toEqual([{ producto_id: productoId }]);
      const { data: costos } = await admin.rpc('costos_de_productos');
      expect((costos ?? []).find((f) => f.presentacion_id === unidadId)?.costo_centavos).toBe(
        2_000,
      );
    },
  );

  it.each(SIN_PERMISO)('%s no ve recetas, unidades ni costos', async (rol) => {
    const cliente = await clienteComo(rol);
    for (const tabla of TABLAS) {
      const { data, error } = await cliente.from(tabla).select('id');
      expect(error).toBeNull();
      expect(data).toEqual([]);
    }
    const { data } = await cliente.rpc('costos_de_productos');
    expect((data ?? []).map((f) => f.producto_id)).not.toContain(productoId);
  });

  it.each(TABLAS)('el visitante no lee %s', async (tabla) => {
    const { error } = await crearClienteSinSesion().from(tabla).select('id');
    expect(error?.code).toBe('42501');
  });

  it('el visitante no pide costos ni guarda recetas', async () => {
    const visitante = crearClienteSinSesion();
    expect((await visitante.rpc('costos_de_productos')).error?.code).toBe('42501');
    const datos = { producto_id: productoId, renglones: [] };
    expect((await visitante.rpc('recetas_guardar', { datos })).error?.code).toBe('42501');
  });

  it('el encargado guarda una receta', async () => {
    const datos = { producto_id: productoId, renglones: [{ insumo_id: insumoId, cantidad: 2 }] };
    const { error } = await (await clienteComo('encargado')).rpc('recetas_guardar', { datos });
    expect(error).toBeNull();
  });

  it.each(SIN_PERMISO)('%s no guarda recetas', async (rol) => {
    const datos = { producto_id: productoId, renglones: [{ insumo_id: insumoId, cantidad: 9 }] };
    const { error } = await (await clienteComo(rol)).rpc('recetas_guardar', { datos });
    expect(error).not.toBeNull();
  });

  it('las recetas no se escriben directo: solo con recetas_guardar', async () => {
    const admin = await clienteComo('admin');
    const { error } = await admin.from('recetas').insert({ producto_id: productoId });
    expect(error?.code).toBe('42501');
    const borrar = await admin.from('recetas').delete().eq('producto_id', productoId);
    expect(borrar.error?.code).toBe('42501');
  });

  it('el admin guarda solo el agregado de una forma: la medida es del Menu', async () => {
    const admin = await clienteComo('admin');
    const tabla = admin.from('costos_de_presentacion');
    const { error } = await tabla
      .update({ agregado_centavos: 700 })
      .eq('presentacion_id', docenaId);
    expect(error).toBeNull();
    const { data } = await admin
      .from('costos_de_presentacion')
      .select('agregado_centavos')
      .eq('presentacion_id', docenaId);
    expect(data).toEqual([{ agregado_centavos: 700 }]);
  });

  it.each(SIN_AJUSTES)('%s no carga ni cambia el agregado', async (rol) => {
    const cliente = await clienteComo(rol);
    const carga = await cliente
      .from('costos_de_presentacion')
      .insert({ presentacion_id: unidadId, agregado_centavos: 1 });
    expect(carga.error).not.toBeNull();
    await cliente
      .from('costos_de_presentacion')
      .update({ agregado_centavos: 1 })
      .eq('presentacion_id', docenaId);
    const { data } = await (
      await clienteComo('admin')
    )
      .from('costos_de_presentacion')
      .select('presentacion_id, agregado_centavos')
      .in('presentacion_id', [unidadId, docenaId]);
    expect(data).toHaveLength(1);
    expect(data![0]!.agregado_centavos).not.toBe(1);
  });

  // Pedido 243: los recargos son del admin, tampoco se leen.
  it('el admin lee los recargos y el encargado no', async () => {
    const leer = async (rol: RolDePrueba) => {
      const { data, error } = await (
        await clienteComo(rol)
      )
        .from('configuracion_de_costos')
        .select('recargo_minimo_porcentaje');
      expect(error).toBeNull();
      return data;
    };
    const admin = await clienteComo('admin');
    expect(await guardarMargenes(admin, { objetivo: 150, minimo: 90 })).toMatchObject({
      ok: true,
    });
    expect(await leer('admin')).toEqual([{ recargo_minimo_porcentaje: 90 }]);
    expect(await leer('encargado')).toEqual([]);
  });

  it.each(['caja', 'encargado'] as const)('%s no cambia los recargos', async (rol) => {
    const cliente = await clienteComo(rol);
    const { error } = await cliente
      .from('configuracion_de_costos')
      .insert({ recargo_objetivo_porcentaje: 10, recargo_minimo_porcentaje: 5 });
    expect(error).not.toBeNull();
    const cambio = await cliente
      .from('configuracion_de_costos')
      .update({ recargo_minimo_porcentaje: 1 })
      .not('id', 'is', null)
      .select('id');
    expect(cambio.data ?? []).toEqual([]);
  });
});
