// Revisión general de Menú, Costos y Materia prima (Santiago, 2026-12-21, pedido 242).
import { afterAll, describe, expect, it } from 'vitest';
import {
  cambiarEstadoDePreparacion,
  fichaDePreparacion,
  guardarPreparacion,
  listarPreparaciones,
} from '../../src/lib/costos/preparaciones';
import { insumoPorId, listarInsumos } from '../../src/lib/materia-prima/consultas';
import { cambiarEstadoDeInsumo, editarInsumo } from '../../src/lib/materia-prima/escritura';
import { usosDeInsumos, usosDelInsumo } from '../../src/lib/materia-prima/usos';
import { guardarProducto } from '../../src/lib/menu/escritura';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras } from '../compras-de-prueba';
import { SiembraDeCostos } from '../costos-de-prueba';
import { idDelLocalPrincipal } from '../locales';
import { borrarMenuDePrueba, sembrarCategoria, sembrarProducto } from '../menu-de-prueba';
import { clienteComo } from '../sesiones';

const costos = new SiembraDeCostos();
const compras = new SiembraDeCompras();
const categorias: string[] = [];
afterAll(async () => {
  await costos.borrar();
  await compras.borrar();
  await borrarMenuDePrueba(categorias);
});
const admin = () => clienteComo('admin');
const secreto = clienteSecretoDePruebas();

async function preparacionCon(insumoId: string) {
  const guardada = await guardarPreparacion(await admin(), {
    id: '',
    nombre: `Crema ${crypto.randomUUID().slice(0, 8)}`,
    unidad: 'g',
    rinde: '1000',
    renglones: [{ insumoId, cantidad: '500' }],
  });
  if (!guardada.ok) throw new Error(guardada.mensaje);
  costos.insumos.push(guardada.datos.id);
  return guardada.datos.id;
}

describe('un insumo que está solo en una preparación', () => {
  it('la cuenta y la muestra', async () => {
    const insumo = await costos.insumo(1_000);
    const id = await preparacionCon(insumo.id);
    const usos = usosDelInsumo(await usosDeInsumos(await admin(), [insumo.id]));
    expect(usos).toMatchObject([{ id, detalle: 'Preparación' }]);
    const ficha = await insumoPorId(await admin(), insumo.id);
    const filtros = { busqueda: ficha!.nombre, desactivados: false, pagina: 1, proveedor: null };
    expect((await listarInsumos(await admin(), filtros)).filas[0]?.recetas).toBe(1);
  });

  it('no cambia en qué se mide, y dice por qué', async () => {
    const insumo = await costos.insumo(1_000);
    await preparacionCon(insumo.id);
    const datos = { nombre: 'Crema de leche', unidad: 'ml' as const, observaciones: '' };
    const cambio = await editarInsumo(await admin(), insumo.id, datos);
    expect(cambio).toEqual({
      ok: false,
      mensaje:
        'Ya está en una receta o en una compra: no se puede cambiar en qué se mide. Cargalo como un insumo nuevo.',
    });
  });
});

describe('la medida de un insumo con compras', () => {
  it('no cambia; sin uso, sí', async () => {
    const proveedor = await compras.proveedor();
    const forma = await compras.forma(proveedor.id);
    const datos = { nombre: `Insumo ${forma.id.slice(0, 8)}`, observaciones: '' };
    const enMl = { ...datos, unidad: 'ml' as const };
    expect((await editarInsumo(await admin(), forma.insumoId, enMl)).ok).toBe(true);
    const compra = {
      clave: crypto.randomUUID(),
      proveedor_id: proveedor.id,
      fecha: '2026-12-01',
      factura: null,
      otros_cargos_centavos: 0,
      renglones: [{ forma_de_compra_id: forma.id, cantidad: 1, precio_unitario_centavos: 1_000 }],
      pago: { tipo: 'pagada', medio: 'transferencia', fecha: '2026-12-01' },
    };
    const { error } = await (
      await admin()
    ).rpc('compras_cargar_varias', { datos: { compras: [compra] } });
    expect(error).toBeNull();
    const enGramos = { ...datos, unidad: 'g' as const };
    expect((await editarInsumo(await admin(), forma.insumoId, enGramos)).ok).toBe(false);
  });
});

describe('una preparación', () => {
  it('ya usada en una receta no cambia en qué se mide, y dice por qué', async () => {
    const insumo = await costos.insumo(1_000);
    const id = await preparacionCon(insumo.id);
    const { producto } = await costos.menu();
    const receta = {
      producto_id: producto.id,
      presentacion_id: null,
      rinde: 1,
      desperdicio_porcentaje: 0,
      renglones: [{ insumo_id: id, cantidad: 10 }],
    };
    const { error } = await (await admin()).rpc('recetas_guardar', { datos: receta });
    expect(error).toBeNull();
    const cambio = await guardarPreparacion(await admin(), {
      id,
      nombre: `Crema ${id.slice(0, 8)}`,
      unidad: 'ml',
      rinde: '1000',
      renglones: [{ insumoId: insumo.id, cantidad: '500' }],
    });
    expect(cambio).toEqual({
      ok: false,
      mensaje:
        'Ya está en una receta: no se puede cambiar en qué se mide. Armala como una preparación nueva.',
    });
  });

  it('se desactiva y se vuelve a usar; la caja no puede', async () => {
    const id = await preparacionCon((await costos.insumo(1_000)).id);
    expect((await cambiarEstadoDePreparacion(await clienteComo('caja'), id, false)).ok).toBe(false);
    expect((await cambiarEstadoDePreparacion(await admin(), id, false)).ok).toBe(true);
    const lista = await listarPreparaciones(await admin());
    expect(lista.find((p) => p.id === id)?.activa).toBe(false);
    expect((await fichaDePreparacion(await admin(), id))?.activa).toBe(false);
    expect((await cambiarEstadoDePreparacion(await admin(), id, true)).ok).toBe(true);
  });

  it('un insumo no se desactiva como si fuera una preparación', async () => {
    const insumo = await costos.insumo(1_000);
    expect((await cambiarEstadoDePreparacion(await admin(), insumo.id, false)).ok).toBe(false);
  });

  it('con un insumo desactivado, dice cuál es', async () => {
    const insumo = await costos.insumo(1_000);
    const id = await preparacionCon(insumo.id);
    await cambiarEstadoDeInsumo(await admin(), insumo.id, false);
    const ficha = await fichaDePreparacion(await admin(), id);
    expect(ficha?.apagados).toMatchObject([{ id: insumo.id, unidad: 'g' }]);
    expect(ficha?.apagados[0]?.nombre).toContain('(desactivado)');
  });
});

describe('un producto que vuelve a su categoría anterior', () => {
  it('no recupera solo su precio viejo', async () => {
    const una = await sembrarCategoria({ compartidos: [150_000] });
    const otra = await sembrarCategoria({ compartidos: [200_000] });
    categorias.push(una.id, otra.id);
    const producto = await sembrarProducto(una, { precios: [70_000] });
    const pasarA = async (categoriaId: string, presentacionId: string) =>
      guardarProducto(
        await admin(),
        {
          id: producto.id,
          categoriaId,
          nombre: producto.nombre,
          descripcion: '',
          etiqueta: '',
          visible: true,
          precios: [{ presentacionId, monto: '', original: '', seVende: true }],
        },
        true,
      );
    expect((await pasarA(otra.id, otra.presentaciones[0]!.id)).ok).toBe(true);
    expect((await pasarA(una.id, una.presentaciones[0]!.id)).ok).toBe(true);
    const { data } = await secreto
      .from('precios')
      .select('activo')
      .eq('producto_id', producto.id)
      .eq('activo', true);
    expect(data).toEqual([]);
  });
});

describe('volver a activar lo que vendía un proveedor viejo', () => {
  it('no cambia el costo: vale el precio que se cargó último', async () => {
    const viejo = await compras.proveedor();
    const nuevo = await compras.proveedor();
    const forma = await compras.forma(viejo.id);
    const union = () => secreto.from('proveedores_de_formas');
    const suya = await union().select('id').eq('forma_de_compra_id', forma.id).single();
    await union().update({ activo: false }).eq('id', suya.data!.id);
    const { error } = await union().insert({
      local_id: await idDelLocalPrincipal(secreto),
      proveedor_id: nuevo.id,
      forma_de_compra_id: forma.id,
      precio_referencia_centavos: 5_000_000,
    });
    expect(error).toBeNull();
    await union().update({ activo: true }).eq('id', suya.data!.id);
    const ficha = await insumoPorId(await admin(), forma.insumoId);
    expect(ficha?.costo_por_unidad).toBe(200);
  });
});
