// Santiago, 2026-12-10 (pedido 221): preparaciones, recetas dentro de recetas.
import { afterAll, describe, expect, it } from 'vitest';
import { listarCostos } from '../../src/lib/costos/consultas';
import { guardarReceta } from '../../src/lib/costos/escritura';
import {
  fichaDePreparacion,
  guardarPreparacion,
  listarPreparaciones,
} from '../../src/lib/costos/preparaciones';
import { listarInsumos } from '../../src/lib/materia-prima/consultas';
import { SiembraDeCostos, sembrarUnidades } from '../costos-de-prueba';
import { clienteComo } from '../sesiones';

const siembra = new SiembraDeCostos();
afterAll(() => siembra.borrar());
const admin = () => clienteComo('admin');

// Crema pastelera: 500 g de un insumo a $10 el gramo ($5.000) que rinden 1.000 g: $5 el gramo.
async function crema(nombre = `Crema ${crypto.randomUUID().slice(0, 8)}`) {
  const insumo = await siembra.insumo(1_000);
  const guardada = await guardarPreparacion(await admin(), {
    id: '',
    nombre,
    unidad: 'g',
    rinde: '1000',
    renglones: [{ insumoId: insumo.id, cantidad: '500' }],
  });
  if (!guardada.ok) throw new Error(guardada.mensaje);
  siembra.insumos.push(guardada.datos.id);
  return { id: guardada.datos.id, nombre, insumo };
}

describe('preparaciones', () => {
  it('cuesta lo que suman sus insumos, dividido lo que rinde', async () => {
    const { id } = await crema();
    const lista = await listarPreparaciones(await admin());
    expect(lista.find((p) => p.id === id)).toMatchObject({ unidad: 'g', costoPorUnidad: 500 });
  });

  it('va con una cantidad en la receta de un producto, y su costo la sigue', async () => {
    const { id } = await crema();
    const { categoria, producto } = await siembra.menu();
    await sembrarUnidades(categoria, 0, 1);
    const receta = await guardarReceta(await admin(), {
      productoId: producto.id,
      presentacionId: '',
      rinde: '1',
      desperdicio: '0',
      renglones: [{ insumoId: id, cantidad: '35' }],
    });
    expect(receta.ok).toBe(true);
    const costos = await listarCostos(await admin(), { filtro: 'todos', q: '' });
    const fila = costos.find((f) => f.productoId === producto.id);
    expect(fila?.presentaciones[0]?.costo).toBe(17_500);
  });

  it('una preparación lleva otra, pero no a sí misma', async () => {
    const base = await crema();
    const relleno = await guardarPreparacion(await admin(), {
      id: '',
      nombre: `Relleno ${crypto.randomUUID().slice(0, 8)}`,
      unidad: 'g',
      rinde: '100',
      renglones: [{ insumoId: base.id, cantidad: '100' }],
    });
    if (!relleno.ok) throw new Error(relleno.mensaje);
    siembra.insumos.push(relleno.datos.id);
    const lista = await listarPreparaciones(await admin());
    expect(lista.find((p) => p.id === relleno.datos.id)?.costoPorUnidad).toBe(500);
    const vuelta = await guardarPreparacion(await admin(), {
      id: base.id,
      nombre: base.nombre,
      unidad: 'g',
      rinde: '1000',
      renglones: [{ insumoId: relleno.datos.id, cantidad: '10' }],
    });
    expect(vuelta).toEqual({ ok: false, mensaje: 'Una preparación no puede llevarse a sí misma.' });
  });

  it('se edita con lo que tenía, y no aparece en Materia prima', async () => {
    const { id, nombre } = await crema();
    const leida = await fichaDePreparacion(await admin(), id);
    expect(leida?.inicial).toMatchObject({ id, nombre, unidad: 'g', rinde: '1.000' });
    expect(leida?.inicial.renglones).toHaveLength(1);
    const insumos = await listarInsumos(await admin(), {
      busqueda: nombre,
      desactivados: false,
      pagina: 1,
      proveedor: null,
    });
    expect(insumos.filas).toHaveLength(0);
  });

  it('caja no arma preparaciones', async () => {
    const insumo = await siembra.insumo(1_000);
    const caja = await guardarPreparacion(await clienteComo('caja'), {
      id: '',
      nombre: 'No va',
      unidad: 'g',
      rinde: '1',
      renglones: [{ insumoId: insumo.id, cantidad: '1' }],
    });
    expect(caja.ok).toBe(false);
  });
});
