import { afterAll, describe, expect, it } from 'vitest';
import { clienteSecretoDePruebas } from '../clientes';
import {
  SiembraDeCostos,
  sembrarGramos,
  sembrarUnidades,
  type DatosDeReceta,
} from '../costos-de-prueba';
import { clienteComo } from '../sesiones';

// Hallazgos 31 y 32 de la verificación de Costos (pedido 147): la receta del producto recuerda si
// rinde en gramos o en unidades, según las formas que el producto vendía al guardarla.
const siembra = new SiembraDeCostos();
afterAll(() => siembra.borrar(), 60_000);

async function guardar(datos: DatosDeReceta) {
  const { error } = await (await clienteComo('admin')).rpc('recetas_guardar', { datos });
  expect(error).toBeNull();
}

async function costosDe(productoId: string) {
  const { data, error } = await (await clienteComo('admin')).rpc('costos_de_productos');
  expect(error).toBeNull();
  return (data ?? []).filter((fila) => fila.producto_id === productoId);
}

// Por cuarto (250 g) y una Unidad; la harina, a 128 centavos el gramo.
async function porPesoYUnidad() {
  const { categoria, producto } = await siembra.menu([500_000, 100_000], ['Por cuarto', 'Unidad']);
  const harina = await siembra.insumo(3_200_000, 25_000);
  await sembrarGramos(categoria, 0, 250);
  const [cuarto, unidad] = categoria.presentaciones.map((p) => p.id);
  return { categoria, producto, harina, cuarto: cuarto!, unidad: unidad! };
}

// 500 g de harina rinden 1000 g: 64 centavos el gramo, 16.000 el cuarto.
const tandaDeUnKilo = (productoId: string, insumoId: string): DatosDeReceta => ({
  producto_id: productoId,
  rinde: 1000,
  renglones: [{ insumo_id: insumoId, cantidad: 500 }],
});

async function apagar(productoId: string, presentacionId: string, localId: string) {
  const { error } = await clienteSecretoDePruebas()
    .from('formas_apagadas')
    .insert({ local_id: localId, producto_id: productoId, presentacion_id: presentacionId });
  expect(error).toBeNull();
}

describe('en qué rinde la receta del producto', () => {
  it('una receta en gramos no se lee en unidades si la categoría suma una forma por unidad', async () => {
    const { categoria, producto, harina, cuarto, unidad } = await porPesoYUnidad();
    await guardar(tandaDeUnKilo(producto.id, harina.id));
    await sembrarUnidades(categoria, 1, 1);
    const filas = await costosDe(producto.id);
    expect(filas.find((f) => f.presentacion_id === cuarto)).toMatchObject({
      costo_centavos: 16_000,
      estado: 'ok',
    });
    // Leer los 1000 g como 1000 unidades daría 64 centavos la unidad: un costo falso.
    expect(filas.find((f) => f.presentacion_id === unidad)).toMatchObject({
      costo_centavos: null,
      estado: 'sin_unidades',
    });
  });

  it('un producto que no vende la forma por unidad usa su receta en gramos', async () => {
    const { categoria, producto, harina, cuarto, unidad } = await porPesoYUnidad();
    await sembrarUnidades(categoria, 1, 1);
    await apagar(producto.id, unidad, categoria.localId);
    await guardar(tandaDeUnKilo(producto.id, harina.id));
    expect(await costosDe(producto.id)).toEqual([
      expect.objectContaining({ presentacion_id: cuarto, costo_centavos: 16_000, estado: 'ok' }),
    ]);
  });

  it('una receta guardada sin medidas en el Menú sigue las que se carguen después', async () => {
    const { categoria, producto } = await siembra.menu([100_000, 1_000_000], ['Unidad', 'Docena']);
    const harina = await siembra.insumo(3_200_000, 25_000);
    await guardar({
      producto_id: producto.id,
      renglones: [{ insumo_id: harina.id, cantidad: 10 }],
    });
    await sembrarUnidades(categoria, 1, 12);
    const docena = categoria.presentaciones[1]!.id;
    expect((await costosDe(producto.id)).find((f) => f.presentacion_id === docena)).toMatchObject({
      costo_centavos: 15_360,
      estado: 'ok',
    });
  });
});
