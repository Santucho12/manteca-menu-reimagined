import { afterAll, describe, expect, it } from 'vitest';
import { crearProveedorConLoQueLeCompras } from '../../src/lib/proveedores/alta';
import { listarProveedores } from '../../src/lib/proveedores/consultas';
import { formasParaUnir } from '../../src/lib/proveedores/uniones';
import type { DatosDeProveedor } from '../../src/lib/proveedores/esquemas';
import { clienteSecretoDePruebas } from '../clientes';
import { borrarInsumos, sembrarFormaDeCompra, sembrarInsumo } from '../materia-prima-de-prueba';
import {
  borrarProveedores,
  idsDeProveedoresLlamados,
  nombreDeProveedor,
} from '../proveedores-de-prueba';
import { clienteComo } from '../sesiones';

// Al cargar un proveedor se elige de Materia prima que le compras, en lugar de escribirlo
// (Santiago, 2026-11-24).
const insumos: string[] = [];
const nombres: string[] = [];

afterAll(async () => {
  await borrarProveedores(await idsDeProveedoresLlamados(nombres));
  await borrarInsumos(insumos);
});

function datos(): DatosDeProveedor {
  const nombre = nombreDeProveedor();
  nombres.push(nombre);
  return { nombre, telefono: '', ubicacion: '', observaciones: '' };
}

async function presentacion(activa = true) {
  const insumo = await sembrarInsumo();
  insumos.push(insumo.id);
  return sembrarFormaDeCompra({
    insumoId: insumo.id,
    localId: insumo.local_id,
    proveedorId: null,
    precioCentavos: null,
    activo: activa,
  });
}

async function unionesDe(proveedorId: string) {
  const { data } = await clienteSecretoDePruebas()
    .from('proveedores_de_formas')
    .select('forma_de_compra_id, precio_referencia_centavos')
    .eq('proveedor_id', proveedorId)
    .order('precio_referencia_centavos', { nullsFirst: true });
  return data;
}

describe('crearProveedorConLoQueLeCompras', () => {
  it('carga el proveedor y le une lo elegido, con su precio si lo tiene', async () => {
    const [harina, azucar] = [await presentacion(), await presentacion()];
    const uniones = [
      { formaId: harina, precio: '32.000' },
      { formaId: azucar, precio: '' },
    ];
    const admin = await clienteComo('admin');
    const resultado = await crearProveedorConLoQueLeCompras(admin, datos(), { uniones }, false);
    if (!resultado.ok || resultado.datos.estado !== 'creado') throw new Error('No se creo');
    expect(await unionesDe(resultado.datos.id)).toEqual([
      { forma_de_compra_id: azucar, precio_referencia_centavos: null },
      { forma_de_compra_id: harina, precio_referencia_centavos: 3_200_000 },
    ]);
  });

  it('sin nada elegido, carga solo el proveedor', async () => {
    const admin = await clienteComo('admin');
    const resultado = await crearProveedorConLoQueLeCompras(admin, datos(), { uniones: [] }, false);
    if (!resultado.ok || resultado.datos.estado !== 'creado') throw new Error('No se creo');
    expect(await unionesDe(resultado.datos.id)).toEqual([]);
  });

  it('si no puede unir lo elegido, lo dice: el proveedor ya quedo cargado', async () => {
    const apagada = await presentacion(false);
    const admin = await clienteComo('admin');
    const proveedor = datos();
    const uniones = [{ formaId: apagada, precio: '' }];
    expect(await crearProveedorConLoQueLeCompras(admin, proveedor, { uniones }, false)).toEqual({
      ok: false,
      mensaje:
        'Cargamos el proveedor, pero no lo que le comprás. Esa forma de compra está desactivada: reactivala en Materia prima.',
    });
    expect(await idsDeProveedoresLlamados([proveedor.nombre])).toHaveLength(1);
  });
});

describe('formasParaUnir, para un proveedor que se esta cargando', () => {
  it('ofrece todas las formas activas, sin las desactivadas', async () => {
    const [activa, apagada] = [await presentacion(), await presentacion(false)];
    const ids = (await formasParaUnir(await clienteComo('admin'))).map((f) => f.id);
    expect(ids).toContain(activa);
    expect(ids).not.toContain(apagada);
  });
});

describe('listarProveedores, con lo que se le compra', () => {
  it('muestra los insumos unidos en lugar del texto de antes', async () => {
    const forma = await presentacion();
    const nombreDelInsumo = (await insumoDeLaForma(forma)) as string;
    const admin = await clienteComo('admin');
    const proveedor = datos();
    const uniones = [{ formaId: forma, precio: '' }];
    await crearProveedorConLoQueLeCompras(admin, proveedor, { uniones }, false);
    const filtros = { busqueda: proveedor.nombre, desactivados: false, pagina: 1, insumo: null };
    const { filas } = await listarProveedores(admin, filtros);
    expect(filas.map((f) => f.que_compra)).toEqual([nombreDelInsumo]);
  });
});

async function insumoDeLaForma(formaId: string) {
  const { data } = await clienteSecretoDePruebas()
    .from('formas_de_compra')
    .select('insumos(nombre)')
    .eq('id', formaId)
    .single();
  return data?.insumos.nombre;
}
