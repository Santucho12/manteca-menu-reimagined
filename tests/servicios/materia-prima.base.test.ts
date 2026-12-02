import { afterAll, describe, expect, it } from 'vitest';
import {
  insumoPorId,
  listarInsumos,
  proveedoresParaElegir,
  type FiltrosDeInsumos,
} from '../../src/lib/materia-prima/consultas';
import {
  cambiarEstadoDeForma,
  cambiarEstadoDeInsumo,
  crearFormasDeCompra,
  crearInsumo,
  editarFormaDeCompra,
  editarInsumo,
} from '../../src/lib/materia-prima/escritura';
import type { DatosDeFormaDeCompra, DatosDeInsumo } from '../../src/lib/materia-prima/esquemas';
import {
  borrarInsumos,
  filaDe,
  nombreDeInsumo,
  sembrarFormaDeCompra,
  sembrarInsumo,
} from '../materia-prima-de-prueba';
import { borrarProveedores, sembrarProveedor } from '../proveedores-de-prueba';
import { clienteComo } from '../sesiones';

const insumos: string[] = [];
const proveedores: string[] = [];
afterAll(async () => {
  await borrarInsumos(insumos);
  await borrarProveedores(proveedores);
});

const TODOS: FiltrosDeInsumos = { busqueda: null, desactivados: false, pagina: 1, proveedor: null };
// La forma no lleva proveedor ni precio: se unen desde Proveedores (pedido 114).
const FORMA: DatosDeFormaDeCompra = { comoSeCompra: 'Bolsa de 25 kg', contenido: '25.000' };

function datos(nombre: string): DatosDeInsumo {
  return { nombre, unidad: 'g', observaciones: '' };
}

async function sembrar(...args: Parameters<typeof sembrarInsumo>) {
  const insumo = await sembrarInsumo(...args);
  insumos.push(insumo.id);
  return insumo;
}

async function admin() {
  return clienteComo('admin');
}

async function filasQueVe(filtros: Partial<FiltrosDeInsumos>) {
  return (await listarInsumos(await admin(), { ...TODOS, ...filtros })).filas;
}

describe('listarInsumos', () => {
  it('busca por nombre y trae el costo de hoy de cada uno', async () => {
    const insumo = await sembrar();
    await sembrarFormaDeCompra({ insumoId: insumo.id, localId: insumo.local_id });
    const [fila] = await filasQueVe({ busqueda: insumo.nombre });
    expect(fila).toMatchObject({
      id: insumo.id,
      unidad_de_uso: 'g',
      costo_por_unidad: 128,
      origen: 'referencia',
    });
  });

  it('busca con y sin acentos (Santiago, 2026-11-28)', async () => {
    const insumo = await sembrar({ nombre: `Café ${nombreDeInsumo()}` });
    const sufijo = insumo.nombre.slice(5);
    expect((await filasQueVe({ busqueda: `cafe ${sufijo}` })).map((f) => f.id)).toEqual([
      insumo.id,
    ]);
    expect((await filasQueVe({ busqueda: `CAFÉ ${sufijo}` })).map((f) => f.id)).toEqual([
      insumo.id,
    ]);
  });

  it('un insumo sin precio viene sin costo', async () => {
    const insumo = await sembrar();
    const [fila] = await filasQueVe({ busqueda: insumo.nombre });
    expect(fila).toMatchObject({ costo_por_unidad: null, origen: null });
  });

  it('los desactivados solo si se piden', async () => {
    const apagado = await sembrar({ activo: false });
    expect(await filasQueVe({ busqueda: apagado.nombre })).toEqual([]);
    const desactivados = await filasQueVe({ busqueda: apagado.nombre, desactivados: true });
    expect(desactivados.map((fila) => fila.id)).toEqual([apagado.id]);
  });

  it('caja no ve insumos', async () => {
    await sembrar();
    const lista = await listarInsumos(await clienteComo('caja'), TODOS);
    expect(lista).toMatchObject({ filas: [], total: 0 });
  });
});

describe('insumoPorId', () => {
  it('trae la ficha con sus formas de compra y quien vende cada una, a cuanto', async () => {
    const insumo = await sembrar();
    const proveedor = await sembrarProveedor();
    proveedores.push(proveedor.id);
    await sembrarFormaDeCompra({
      insumoId: insumo.id,
      localId: insumo.local_id,
      proveedorId: proveedor.id,
    });
    const ficha = await insumoPorId(await admin(), insumo.id);
    expect(ficha).toMatchObject({ id: insumo.id, costo_por_unidad: 128, origen: 'referencia' });
    expect(ficha!.formas).toEqual([
      expect.objectContaining({
        como_se_compra: 'Bolsa de 25 kg',
        contenido: 25000,
        activo: true,
        proveedores: [
          expect.objectContaining({
            proveedorId: proveedor.id,
            proveedor: proveedor.nombre,
            referenciaCentavos: 3_200_000,
            activo: true,
          }),
        ],
      }),
    ]);
  });

  it('un id mal escrito o de otro local no trae nada', async () => {
    const ajeno = await sembrar({ otroLocal: true });
    expect(await insumoPorId(await admin(), 'no-es-un-id')).toBeNull();
    expect(await insumoPorId(await admin(), ajeno.id)).toBeNull();
  });
});

describe('crear y editar insumos', () => {
  it('crea uno y, con un nombre repetido, pide confirmar', async () => {
    const nombre = nombreDeInsumo();
    const creado = await crearInsumo(await admin(), datos(nombre), false);
    if (!creado.ok || creado.datos.estado !== 'creado') throw new Error('No se creo');
    insumos.push(creado.datos.id);
    expect(await crearInsumo(await admin(), datos(nombre.toLowerCase()), false)).toEqual({
      ok: true,
      datos: { estado: 'confirmar', nombre },
    });
  });

  it('edita, desactiva y reactiva', async () => {
    const insumo = await sembrar();
    const cliente = await admin();
    expect((await editarInsumo(cliente, insumo.id, datos('Manteca'))).ok).toBe(true);
    expect((await cambiarEstadoDeInsumo(cliente, insumo.id, false)).ok).toBe(true);
    expect(await filaDe('insumos', insumo.id)).toMatchObject({ nombre: 'Manteca', activo: false });
    expect((await cambiarEstadoDeInsumo(cliente, insumo.id, true)).ok).toBe(true);
  });

  it('caja no crea, y uno de otro local no se edita', async () => {
    const ajeno = await sembrar({ otroLocal: true });
    expect(await crearInsumo(await clienteComo('caja'), datos(nombreDeInsumo()), true)).toEqual({
      ok: false,
      mensaje: 'No tenés permiso para hacer esto.',
    });
    expect(await editarInsumo(await admin(), ajeno.id, datos('Robado'))).toEqual({
      ok: false,
      mensaje: 'Ese insumo ya no está disponible. Recargá la página.',
    });
  });
});

describe('formas de compra', () => {
  it('crea varias de una vez, edita una y la desactiva', async () => {
    const insumo = await sembrar();
    const cliente = await admin();
    const maple = { comoSeCompra: 'Maple de 30', contenido: '30' };
    const creadas = await crearFormasDeCompra(cliente, insumo.id, { formas: [FORMA, maple] });
    if (!creadas.ok) throw new Error(creadas.mensaje);
    expect(creadas.datos.ids).toHaveLength(2);
    const id = creadas.datos.ids[0]!;
    await editarFormaDeCompra(cliente, id, { ...FORMA, contenido: '50.000' });
    expect((await cambiarEstadoDeForma(cliente, id, false)).ok).toBe(true);
    expect(await filaDe('formas_de_compra', id)).toMatchObject({ contenido: 50000, activo: false });
  });

  it('a un insumo desactivado no se le agregan formas', async () => {
    const apagado = await sembrar({ activo: false });
    expect(await crearFormasDeCompra(await admin(), apagado.id, { formas: [FORMA] })).toEqual({
      ok: false,
      mensaje: 'Reactivá primero el insumo.',
    });
  });
});

describe('proveedoresParaElegir', () => {
  it('ofrece los activos y, al editar, tambien el que ya tenia aunque este desactivado', async () => {
    const activo = await sembrarProveedor();
    const apagado = await sembrarProveedor({ activo: false });
    proveedores.push(activo.id, apagado.id);
    const nuevos = (await proveedoresParaElegir(await admin(), null)).map((p) => p.id);
    expect(nuevos).toContain(activo.id);
    expect(nuevos).not.toContain(apagado.id);
    const alEditar = await proveedoresParaElegir(await admin(), apagado.id);
    expect(alEditar).toContainEqual({ id: apagado.id, nombre: apagado.nombre });
  });
});
