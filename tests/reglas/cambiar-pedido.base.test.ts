import { afterAll, describe, expect, it } from 'vitest';
import type { Json } from '../../src/lib/supabase/tipos';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import { clienteComo } from '../sesiones';

// Cambiar un pedido (Santiago, 2026-11-26, pedido 124): se anula el anterior y se crea el nuevo
// en un solo paso. Nada se borra.
const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar(), 120_000);

async function armar() {
  const proveedor = await siembra.proveedor();
  const forma = await siembra.forma(proveedor.id);
  const datos = pedidoDe(proveedor.id, forma.id, 2);
  const admin = await clienteComo('admin');
  const { data, error } = await admin.rpc('compras_pedir', { datos });
  if (error) throw new Error(error.message);
  const hace = new Date(Date.now() - 6 * 86_400_000).toISOString();
  await clienteSecretoDePruebas().from('compras').update({ fecha_creacion: hace }).eq('id', data!);
  return { proveedor, forma, id: data!, armado: await leer(data!) };
}

const pedidoDe = (proveedorId: string, formaId: string, cantidad: number, extra = {}) =>
  ({
    proveedor_id: proveedorId,
    clave: unaClave(),
    renglones: [{ forma_de_compra_id: formaId, cantidad }],
    ...extra,
  }) as unknown as Json;

async function leer(id: string) {
  const { data } = await clienteSecretoDePruebas()
    .from('compras')
    .select(
      'estado, anulado, motivo_anulacion, fecha_creacion, renglones_de_compra(cantidad_pedida)',
    )
    .eq('id', id)
    .single();
  return data!;
}

const cambiar = async (datos: Json, rol: 'admin' | 'caja' = 'admin') =>
  (await clienteComo(rol)).rpc('compras_cambiar_pedido', { datos });

describe('compras_cambiar_pedido', () => {
  it('anula el anterior y deja el nuevo con la misma fecha', async () => {
    const { proveedor, forma, id, armado } = await armar();
    const datos = pedidoDe(proveedor.id, forma.id, 5, { pedido_id: id });
    const { data: nuevo, error } = await cambiar(datos);
    expect(error).toBeNull();
    expect(nuevo).not.toBe(id);
    expect(await leer(id)).toMatchObject({
      anulado: true,
      motivo_anulacion: 'Se cambió el pedido',
    });
    expect(await leer(nuevo!)).toMatchObject({
      estado: 'pedida',
      anulado: false,
      fecha_creacion: armado.fecha_creacion,
      renglones_de_compra: [{ cantidad_pedida: 5 }],
    });
    // El mismo envio dos veces no crea otro.
    expect((await cambiar(datos)).data).toBe(nuevo);
  });

  it('si el nuevo no es valido, el anterior queda como estaba', async () => {
    const { proveedor, forma, id } = await armar();
    const { error } = await cambiar(pedidoDe(proveedor.id, forma.id, 0, { pedido_id: id }));
    expect(error?.code).toBe('PU310');
    expect(await leer(id)).toMatchObject({ anulado: false });
  });

  it('un pedido anulado o de otro proveedor no se cambia', async () => {
    const { proveedor, forma, id } = await armar();
    const otro = await siembra.proveedor();
    const formaDeOtro = await siembra.forma(otro.id);
    const ajeno = await cambiar(pedidoDe(otro.id, formaDeOtro.id, 1, { pedido_id: id }));
    expect(ajeno.error?.code).toBe('PU306');
    await (await clienteComo('admin')).rpc('compras_anular', { la_compra: id, motivo: 'No va' });
    const anulado = await cambiar(pedidoDe(proveedor.id, forma.id, 1, { pedido_id: id }));
    expect(anulado.error?.code).toBe('PU306');
  });

  it('caja no cambia pedidos', async () => {
    const { proveedor, forma, id } = await armar();
    const { error } = await cambiar(pedidoDe(proveedor.id, forma.id, 1, { pedido_id: id }), 'caja');
    expect(error?.code).toBe('PU300');
    expect(await leer(id)).toMatchObject({ anulado: false });
  });
});
