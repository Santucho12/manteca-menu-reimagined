import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { editarVenta } from '../../src/lib/ventas/editar';
import { guardarVentaDelMostrador } from '../../src/lib/vender/escritura';
import { clienteSecretoDePruebas } from '../clientes';
import { sembrarCategoria, sembrarProducto, type CategoriaSembrada } from '../menu-de-prueba';
import { clienteComo } from '../sesiones';
import { borrarVentas, ventaDe } from '../ventas-de-prueba';

// Hallazgo 33 de la verificación de Costos (pedido 147): la venta guarda el costo de su
// momento, y editarla después no lo cambia por el de hoy.
const ventas: string[] = [];
let categoria: CategoriaSembrada;
let producto: { id: string };

beforeAll(async () => {
  categoria = await sembrarCategoria({ presentaciones: ['Unidad', 'Docena'] });
  producto = await sembrarProducto(categoria, { precios: [100_000, 1_000_000] });
}, 30_000);

afterAll(() => borrarVentas(ventas, { categoriasDelMenu: [categoria.id] }), 30_000);

const forma = (indice: number) => categoria.presentaciones[indice]!.id;

// Una venta de dos unidades que guardó $123,45 de costo cada una.
async function ventaConCosto() {
  const resultado = await guardarVentaDelMostrador(await clienteComo('caja'), {
    clave: crypto.randomUUID(),
    renglones: [
      { productoId: producto.id, presentacionId: forma(0), cantidad: 2, precioCentavos: 100_000 },
    ],
    pagos: [{ medio: 'efectivo', montoCentavos: 200_000 }],
  });
  if (!resultado.ok) throw new Error(resultado.mensaje);
  ventas.push(resultado.datos.id);
  const { error } = await clienteSecretoDePruebas()
    .from('renglones_de_venta')
    .update({ costo_unitario_centavos: 12_345 })
    .eq('venta_id', resultado.datos.id);
  if (error) throw new Error(error.message);
  return resultado.datos.id;
}

async function editar(id: string, renglones: Parameters<typeof editarVenta>[1]['renglones']) {
  const total = renglones.reduce((suma, r) => suma + r.cantidad * r.precioCentavos, 0);
  const resultado = await editarVenta(await clienteComo('admin'), {
    id,
    renglones,
    pagos: [{ medio: 'debito', montoCentavos: total }],
    motivo: 'Se cobró con débito',
  });
  expect(resultado.ok).toBe(true);
  return (await ventaDe(id)).renglones;
}

describe('editar una venta', () => {
  it('conserva el costo que guardó, aunque cambie la cantidad o el medio de pago', async () => {
    const id = await ventaConCosto();
    const renglones = await editar(id, [
      { productoId: producto.id, presentacionId: forma(0), cantidad: 3, precioCentavos: 100_000 },
    ]);
    expect(renglones).toEqual([
      expect.objectContaining({ cantidad: 3, costo_unitario_centavos: 12_345 }),
    ]);
  });

  it('lo que se suma o cambia de forma toma el costo de hoy', async () => {
    const id = await ventaConCosto();
    const renglones = await editar(id, [
      { productoId: producto.id, presentacionId: forma(1), cantidad: 1, precioCentavos: 1_000_000 },
    ]);
    // El producto no tiene receta: hoy no tiene costo.
    expect(renglones).toEqual([
      expect.objectContaining({ presentacion_id: forma(1), costo_unitario_centavos: null }),
    ]);
  });
});
