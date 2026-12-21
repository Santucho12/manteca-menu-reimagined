import type { Cliente } from '../supabase/cliente';
import { todas } from '../supabase/todas';
import { sinAcentos } from '../panel/sinAcentos';
import { POR_PAGINA, cantidadDePaginas } from '../usuarios/presentacion';
import { resumenDeLoQueLeCompras } from './loQueLeCompras';

export type FiltrosDeProveedores = {
  busqueda: string | null;
  desactivados: boolean;
  pagina: number;
  /** Solo a quienes se les compra este insumo (Santiago, 2026-11-24). */
  insumo: string | null;
};
export type FilaDeProveedor = {
  id: string;
  nombre: string;
  telefono: string | null;
  /** En la lista, los insumos que se le compran (pedido 114); si no hay, el texto de antes. */
  que_compra: string | null;
  activo: boolean;
};
export type Proveedor = FilaDeProveedor & {
  ubicacion: string | null;
  observaciones: string | null;
};
export type ListaDeProveedores = { filas: FilaDeProveedor[]; total: number; pagina: number };

type Filtrable<T> = {
  eq(columna: string, valor: boolean): T;
  ilike(columna: string, patron: string): T;
  in(columna: string, valores: string[]): T;
};
type Ids = string[] | null;

// En ilike, % y _ son comodines y PostgREST lee * como %: los dos primeros se escapan y el *
// pasa a _, un comodin de un solo caracter que despues se descarta comparando exacto.
export function escapado(texto: string): string {
  return texto.replace(/[\\%_]/g, '\\$&').replace(/\*/g, '_');
}

export function patronDe(texto: string): string {
  return `%${escapado(texto)}%`;
}

/** `ids`: a quienes se les compra el insumo elegido; null si no se filtra por insumo. */
function filtrar<T extends Filtrable<T>>(
  consulta: T,
  { busqueda, desactivados }: FiltrosDeProveedores,
  ids: Ids,
): T {
  const porEstado = consulta.eq('activo', !desactivados);
  const porInsumo = ids ? porEstado.in('id', ids) : porEstado;
  return busqueda ? porInsumo.ilike('busqueda', patronDe(sinAcentos(busqueda))) : porInsumo;
}

/** Los proveedores a los que hoy se les compra un insumo, en cualquier presentación. */
async function proveedoresDelInsumo(cliente: Cliente, insumo: string | null): Promise<Ids> {
  if (!insumo) return null;
  const uniones = await todas<{ proveedor_id: string }>((desde, hasta) =>
    cliente
      .from('proveedores_de_formas')
      .select('proveedor_id, formas_de_compra!inner(insumo_id)')
      .eq('formas_de_compra.insumo_id', insumo)
      .eq('activo', true)
      .order('id')
      .range(desde, hasta),
  );
  return [...new Set(uniones.map((u) => u.proveedor_id))];
}

async function contar(cliente: Cliente, filtros: FiltrosDeProveedores, ids: Ids) {
  const consulta = cliente.from('proveedores').select('id', { count: 'exact', head: true });
  const { count, error } = await filtrar(consulta, filtros, ids);
  if (error) throw new Error(`No pudimos contar los proveedores: ${error.message}`);
  return count ?? 0;
}

const COLUMNAS_DE_LA_LISTA =
  'id, nombre, telefono, que_compra, activo, proveedores_de_formas(activo, formas_de_compra(insumos(nombre)))';

/** Una pagina de proveedores del local, por nombre. RLS deja leerlos solo al admin activo. */
export async function listarProveedores(
  cliente: Cliente,
  filtros: FiltrosDeProveedores,
): Promise<ListaDeProveedores> {
  const ids = await proveedoresDelInsumo(cliente, filtros.insumo);
  const total = await contar(cliente, filtros, ids);
  const pagina = Math.min(filtros.pagina, cantidadDePaginas(total));
  const desde = (pagina - 1) * POR_PAGINA;
  const consulta = cliente.from('proveedores').select(COLUMNAS_DE_LA_LISTA);
  const { data, error } = await filtrar(consulta, filtros, ids)
    .order('nombre')
    .order('id')
    .range(desde, desde + POR_PAGINA - 1);
  if (error) throw new Error(`No pudimos leer los proveedores: ${error.message}`);
  const filas = data.map(({ proveedores_de_formas: uniones, ...fila }) => ({
    ...fila,
    que_compra: resumenDeLoQueLeCompras(fila.que_compra, uniones),
  }));
  return { filas, total, pagina };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Un id mal escrito en la URL no es un error: no hay proveedor, y la pantalla da 404. */
export async function proveedorPorId(cliente: Cliente, id: string): Promise<Proveedor | null> {
  if (!UUID.test(id)) return null;
  const { data, error } = await cliente
    .from('proveedores')
    .select('id, nombre, telefono, que_compra, activo, ubicacion, observaciones')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(`No pudimos leer el proveedor: ${error.message}`);
  return data;
}

/** El nombre de un proveedor del local que se llama igual, sin importar mayusculas. */
export async function nombreRepetido(cliente: Cliente, nombre: string): Promise<string | null> {
  const buscado = nombre.trim().toLowerCase();
  const { data, error } = await cliente
    .from('proveedores')
    .select('nombre')
    .ilike('nombre', escapado(nombre.trim()))
    .limit(20);
  if (error) throw new Error(`No pudimos revisar el nombre: ${error.message}`);
  return data.find((fila) => fila.nombre.toLowerCase() === buscado)?.nombre ?? null;
}
