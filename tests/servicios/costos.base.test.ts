import { afterAll, describe, expect, it } from 'vitest';
import {
  cuantosDebajoDelMinimo,
  insumosParaReceta,
  listarCostos,
  margenesDelLocal,
  presentacionesParaAjustar,
  recetaDelProducto,
} from '../../src/lib/costos/consultas';
import { guardarAgregado, guardarMargenes, guardarReceta } from '../../src/lib/costos/escritura';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCostos, sembrarUnidades } from '../costos-de-prueba';
import { idDelLocalPrincipal } from '../locales';
import { clienteComo } from '../sesiones';

const siembra = new SiembraDeCostos();
afterAll(async () => {
  await siembra.borrar();
  const secreto = clienteSecretoDePruebas();
  await secreto
    .from('configuracion_de_costos')
    .delete()
    .eq('local_id', await idDelLocalPrincipal(secreto));
});

const admin = () => clienteComo('admin');

// Un producto a $1.000 la unidad, con 35 g de un insumo a $10 el gramo: costo $350.
async function productoConCosto(precios: (number | null)[] = [100_000, 1_000_000]) {
  const { categoria, producto } = await siembra.menu(precios);
  const insumo = await siembra.insumo(1_000);
  await sembrarUnidades(categoria, 0, 1);
  const resultado = await guardarReceta(await admin(), {
    productoId: producto.id,
    presentacionId: '',
    rinde: '1',
    desperdicio: '0',
    renglones: [{ insumoId: insumo.id, cantidad: '35' }],
  });
  if (!resultado.ok) throw new Error(resultado.mensaje);
  return { categoria, producto, insumo };
}

async function filaDe(productoId: string, filtro: 'todos' | 'debajo' | 'sin_costo' = 'todos') {
  const lista = await listarCostos(await admin(), { filtro, q: '' });
  return lista.find((fila) => fila.productoId === productoId);
}

describe('listarCostos', () => {
  it('cada presentacion con su costo, el precio del menu y la ganancia', async () => {
    const { producto } = await productoConCosto();
    const fila = await filaDe(producto.id);
    expect(fila?.presentaciones[0]).toMatchObject({
      nombre: 'Unidad',
      unidades: 1,
      gramos: null,
      costo: 35_000,
      precio: 100_000,
      ganancia: 65_000,
      porcentaje: expect.closeTo(185.71, 1), // El recargo (pedido 222).
    });
    expect(fila?.presentaciones[1]).toMatchObject({
      nombre: 'Docena',
      motivo: 'Falta la medida en el Menú o una receta propia',
    });
  });

  it('sin precio propio usa el de la categoria', async () => {
    const { categoria, producto } = await siembra.menu([null, null]);
    await clienteSecretoDePruebas().from('precios').insert({
      local_id: categoria.localId,
      presentacion_id: categoria.presentaciones[0]!.id,
      producto_id: null,
      monto_centavos: 90_000,
    });
    expect((await filaDe(producto.id))?.presentaciones[0]?.precio).toBe(90_000);
  });

  it('filtra lo que quedo debajo del minimo y lo que no tiene receta', async () => {
    const barato = await productoConCosto([50_000, null]);
    const sinReceta = await siembra.menu();
    expect(await filaDe(barato.producto.id, 'debajo')).toBeDefined();
    expect(await filaDe(sinReceta.producto.id, 'debajo')).toBeUndefined();
    expect(await filaDe(sinReceta.producto.id, 'sin_costo')).toBeDefined();
  });

  it('cuenta los productos debajo del minimo, para el aviso de Inicio', async () => {
    const antes = await cuantosDebajoDelMinimo(await admin());
    await productoConCosto([50_000, null]);
    expect(await cuantosDebajoDelMinimo(await admin())).toBe(antes + 1);
    expect(await cuantosDebajoDelMinimo(await clienteComo('caja'))).toBe(0);
  });

  it('caja no ve costos', async () => {
    await productoConCosto();
    expect(await listarCostos(await clienteComo('caja'), { filtro: 'todos', q: '' })).toEqual([]);
  });
});

describe('recetaDelProducto', () => {
  it('trae los insumos con lo que cuestan y lo que aportan', async () => {
    const { producto, insumo } = await productoConCosto();
    const receta = await recetaDelProducto(await admin(), producto.id);
    expect(receta?.base?.renglones).toEqual([
      expect.objectContaining({
        insumoId: insumo.id,
        nombre: insumo.nombre,
        cantidad: 35,
        aporte: 35_000,
      }),
    ]);
    expect(receta?.presentaciones.map((p) => p.nombre)).toEqual(['Unidad', 'Docena']);
  });

  it('un id mal escrito no trae nada', async () => {
    expect(await recetaDelProducto(await admin(), 'no-es-un-id')).toBeNull();
  });
});

describe('insumosParaReceta', () => {
  it('ofrece los activos, por nombre, con su unidad', async () => {
    const insumo = await siembra.insumo(1_000, 1, 'ml');
    const lista = await insumosParaReceta(await admin());
    expect(lista).toContainEqual({
      id: insumo.id,
      nombre: insumo.nombre,
      unidad: 'ml',
      esPreparacion: false,
    });
    expect(await insumosParaReceta(await clienteComo('caja'))).toEqual([]);
  });
});

describe('guardar', () => {
  it('un insumo repetido se explica', async () => {
    const { producto, insumo } = await productoConCosto();
    const renglon = { insumoId: insumo.id, cantidad: '1' };
    const datos = { productoId: producto.id, presentacionId: '', rinde: '1', desperdicio: '0' };
    expect(await guardarReceta(await admin(), { ...datos, renglones: [renglon, renglon] })).toEqual(
      {
        ok: false,
        mensaje: 'Un insumo está dos veces en la receta.',
      },
    );
  });

  it('el agregado se carga y se cambia, y la medida viene del Menu', async () => {
    const { categoria } = await siembra.menu();
    await sembrarUnidades(categoria, 1, 12);
    const docena = categoria.presentaciones[1]!.id;
    expect((await guardarAgregado(await admin(), docena, { agregado: '' })).ok).toBe(true);
    expect((await guardarAgregado(await admin(), docena, { agregado: '500' })).ok).toBe(true);
    const ajustes = await presentacionesParaAjustar(await admin());
    const presentaciones = ajustes.flatMap((c) => c.presentaciones);
    expect(presentaciones.find((p) => p.id === docena)).toMatchObject({
      medida: '12 unidades',
      agregadoCentavos: 50_000,
    });
    const unidad = categoria.presentaciones[0]!.id;
    expect(presentaciones.find((p) => p.id === unidad)).toMatchObject({ medida: null });
  });

  it('los recargos se guardan y se leen, y sin cargar valen 186 y 100 (pedido 222)', async () => {
    const cliente = await admin();
    expect(await margenesDelLocal(await clienteComo('adminOtroLocal'))).toEqual({
      objetivo: 186,
      minimo: 100,
    });
    expect((await guardarMargenes(cliente, { objetivo: 250, minimo: 150 })).ok).toBe(true);
    expect((await guardarMargenes(cliente, { objetivo: 200, minimo: 100 })).ok).toBe(true);
    expect(await margenesDelLocal(cliente)).toEqual({ objetivo: 200, minimo: 100 });
  });
});
