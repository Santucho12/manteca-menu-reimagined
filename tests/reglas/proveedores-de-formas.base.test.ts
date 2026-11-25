import { afterAll, describe, expect, it } from 'vitest';
import { idDeCuentaDePrueba, registrosDe } from '../consultas-de-prueba';
import { borrarInsumos, sembrarFormaDeCompra, sembrarInsumo } from '../materia-prima-de-prueba';
import { borrarProveedores, sembrarProveedor } from '../proveedores-de-prueba';
import { clienteComo } from '../sesiones';

// La presentacion (Bolsa de 25 kg) es del insumo; quien la vende y a cuanto se une desde
// Proveedores (Santiago, 2026-11-24, pedido 114).
const insumos: string[] = [];
const proveedores: string[] = [];

afterAll(async () => {
  await borrarInsumos(insumos);
  await borrarProveedores(proveedores);
});

async function proveedorNuevo(otroLocal = false) {
  const proveedor = await sembrarProveedor({ otroLocal });
  proveedores.push(proveedor.id);
  return proveedor.id;
}

/** Una presentacion de un insumo nuevo, sin ningun proveedor. */
async function presentacion(activa = true) {
  const insumo = await sembrarInsumo();
  insumos.push(insumo.id);
  const id = await sembrarFormaDeCompra({
    insumoId: insumo.id,
    localId: insumo.local_id,
    proveedorId: null,
    precioCentavos: null,
    activo: activa,
  });
  return { id, insumoId: insumo.id };
}

async function unir(proveedorId: string, formaId: string, precio: number | null = 3_000_000) {
  return (await clienteComo('admin'))
    .from('proveedores_de_formas')
    .insert({
      proveedor_id: proveedorId,
      forma_de_compra_id: formaId,
      precio_referencia_centavos: precio,
    })
    .select('id')
    .single();
}

async function costoDe(insumoId: string) {
  const { data, error } = await (await clienteComo('admin')).rpc('costo_de_insumos');
  expect(error).toBeNull();
  return (data ?? []).find((fila) => fila.insumo_id === insumoId);
}

describe('lo que se le compra a cada proveedor', () => {
  it('el admin une un proveedor a una presentacion con su precio, y queda en la auditoria', async () => {
    const forma = await presentacion();
    const { data, error } = await unir(await proveedorNuevo(), forma.id);
    expect(error).toBeNull();
    const [registro] = await registrosDe(data!.id);
    expect(registro).toMatchObject({
      accion: 'alta',
      usuario_id: await idDeCuentaDePrueba('admin'),
    });
  });

  it('una presentacion la venden varios proveedores, y un proveedor vende varias', async () => {
    const [harina, azucar] = [await presentacion(), await presentacion()];
    const [molino, mayorista] = [await proveedorNuevo(), await proveedorNuevo()];
    for (const [proveedor, forma] of [
      [molino, harina],
      [mayorista, harina],
      [mayorista, azucar],
    ] as const) {
      expect((await unir(proveedor, forma.id)).error).toBeNull();
    }
  });

  it('el mismo proveedor no se une dos veces a la misma presentacion', async () => {
    const forma = await presentacion();
    const proveedor = await proveedorNuevo();
    await unir(proveedor, forma.id);
    expect((await unir(proveedor, forma.id)).error?.code).toBe('23505');
  });

  it('un proveedor de otro local no se une: PI301', async () => {
    const forma = await presentacion();
    expect((await unir(await proveedorNuevo(true), forma.id)).error?.code).toBe('PI301');
  });

  it('a una presentacion desactivada no se le suman proveedores: PI304', async () => {
    const forma = await presentacion(false);
    expect((await unir(await proveedorNuevo(), forma.id)).error?.code).toBe('PI304');
  });

  it('caja no ve lo que se le compra a cada proveedor', async () => {
    const { data, error } = await (
      await clienteComo('caja')
    )
      .from('proveedores_de_formas')
      .select('id');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
});

describe('el costo de un insumo sin compras', () => {
  it('sale del precio de proveedor cambiado por ultima vez', async () => {
    const forma = await presentacion();
    const viejo = (await unir(await proveedorNuevo(), forma.id, 2_500_000)).data!.id;
    await unir(await proveedorNuevo(), forma.id, 3_000_000);
    await (
      await clienteComo('admin')
    )
      .from('proveedores_de_formas')
      .update({ precio_referencia_centavos: 2_000_000 })
      .eq('id', viejo);
    // $20.000 la bolsa de 25 kg: 80 centavos el gramo.
    expect(await costoDe(forma.insumoId)).toMatchObject({
      costo_por_unidad: 80,
      origen: 'referencia',
    });
  });

  it('un proveedor que ya no lo vende no cuenta', async () => {
    const forma = await presentacion();
    const union = (await unir(await proveedorNuevo(), forma.id)).data!.id;
    await (
      await clienteComo('admin')
    )
      .from('proveedores_de_formas')
      .update({ activo: false })
      .eq('id', union);
    expect(await costoDe(forma.insumoId)).toMatchObject({ costo_por_unidad: null, origen: null });
  });
});
