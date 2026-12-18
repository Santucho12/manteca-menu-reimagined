import { afterAll, describe, expect, it } from 'vitest';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCostos, sembrarUnidades } from '../costos-de-prueba';
import { sembrarProducto, type CategoriaSembrada } from '../menu-de-prueba';
import { clienteComo } from '../sesiones';
import { borrarVentas, sembrarVenta } from '../ventas-de-prueba';

// Santiago, 2026-12-17 (pedido 226): las facturas surtidas no dicen cuáles fueron. Su costo es el
// promedio del de las facturas de la categoría que tienen receta.
const siembra = new SiembraDeCostos();
const ventas: string[] = [];
afterAll(async () => {
  await borrarVentas(ventas);
  await siembra.borrar();
});

async function conReceta(productoId: string, insumoId: string, cantidad: number) {
  const { error } = await (
    await clienteComo('admin')
  ).rpc('recetas_guardar', {
    datos: { producto_id: productoId, renglones: [{ insumo_id: insumoId, cantidad }] },
  });
  if (error) throw new Error(error.message);
}

async function venderSurtida(categoria: CategoriaSembrada, cantidad: number) {
  const { id } = await sembrarVenta({ fecha: '2026-03-05' });
  ventas.push(id);
  const secreto = clienteSecretoDePruebas();
  const { data: venta } = await secreto.from('ventas').select('local_id').eq('id', id).single();
  const { data, error } = await secreto
    .from('renglones_de_venta')
    .insert({
      local_id: venta!.local_id,
      venta_id: id,
      producto_id: null,
      presentacion_id: categoria.presentaciones[0]!.id,
      descripcion: 'Facturas surtidas · Unidad',
      cantidad,
      precio_unitario_centavos: 100_000,
      subtotal_centavos: cantidad * 100_000,
      surtida: true,
    })
    .select('costo_unitario_centavos')
    .single();
  if (error) throw new Error(error.message);
  return data.costo_unitario_centavos;
}

describe('el costo de las facturas surtidas', () => {
  it('es el promedio de las facturas con receta; las que no tienen no cuentan', async () => {
    const { categoria, producto } = await siembra.menu();
    await sembrarUnidades(categoria, 0, 1);
    const insumo = await siembra.insumo(1_000);
    await conReceta(producto.id, insumo.id, 35);
    const otra = await sembrarProducto(categoria, { precios: [100_000, 1_000_000] });
    await conReceta(otra.id, insumo.id, 45);
    await sembrarProducto(categoria, { precios: [100_000, 1_000_000] });
    expect(await venderSurtida(categoria, 3)).toBe(40_000);
  });

  it('si ninguna tiene receta, queda sin costo', async () => {
    const { categoria } = await siembra.menu();
    await sembrarUnidades(categoria, 0, 1);
    expect(await venderSurtida(categoria, 1)).toBeNull();
  });
});
