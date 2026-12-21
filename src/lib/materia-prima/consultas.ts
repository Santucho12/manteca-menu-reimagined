import { escapado, patronDe } from '../proveedores/consultas';
import { sinAcentos } from '../panel/sinAcentos';
import { idsSinPrecioEnRecetas } from '../inicio/lecturasDeMateriaPrima';
import type { Cliente } from '../supabase/cliente';
import { todas } from '../supabase/todas';
import { POR_PAGINA, cantidadDePaginas } from '../usuarios/presentacion';
import type { OrigenDelCosto, UnidadDeUso } from './costo';
import { recetasPorInsumo, renglonesDeReceta } from './usos';

export type FiltrosDeInsumos = {
  busqueda: string | null;
  desactivados: boolean;
  pagina: number;
  /** Solo lo que se le compra a este proveedor (Santiago, 2026-11-24). */
  proveedor: string | null;
  /** Solo los que se usan en recetas y no tienen precio: el aviso de Inicio (pedido 120). */
  sinPrecio?: boolean;
};
export type CostoDeInsumo = {
  costo_por_unidad: number | null;
  origen: OrigenDelCosto;
  fecha_origen: string | null;
};
export type FilaDeInsumo = CostoDeInsumo & {
  id: string;
  nombre: string;
  unidad_de_uso: UnidadDeUso;
  activo: boolean;
};
/** Un proveedor que vende una forma de compra, con su precio de referencia (pedido 114). */
export type ProveedorDeLaForma = {
  unionId: string;
  proveedorId: string;
  proveedor: string;
  referenciaCentavos: number | null;
  activo: boolean;
};
export type FormaDeCompra = {
  id: string;
  como_se_compra: string;
  contenido: number;
  activo: boolean;
  proveedores: ProveedorDeLaForma[];
};
export type Insumo = FilaDeInsumo & { observaciones: string | null; formas: FormaDeCompra[] };
export type FilaDeLaLista = FilaDeInsumo & { recetas: number };
export type ListaDeInsumos = { filas: FilaDeLaLista[]; total: number; pagina: number };

const SIN_COSTO: CostoDeInsumo = { costo_por_unidad: null, origen: null, fecha_origen: null };
const COLUMNAS = 'id, nombre, unidad_de_uso, activo';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Filtrable<T> = {
  eq(columna: string, valor: boolean): T;
  ilike(c: string, p: string): T;
  in(columna: string, valores: string[]): T;
};

/** `ids`: los insumos del proveedor elegido; null si no se filtra por proveedor. */
function filtrar<T extends Filtrable<T>>(consulta: T, filtros: FiltrosDeInsumos, ids: Ids): T {
  // Las preparaciones viven en Costos, no en Materia prima (pedido 221).
  const porEstado = consulta.eq('activo', !filtros.desactivados).eq('es_preparacion', false);
  const porProveedor = ids ? porEstado.in('id', ids) : porEstado;
  return filtros.busqueda
    ? porProveedor.ilike('busqueda', patronDe(sinAcentos(filtros.busqueda)))
    : porProveedor;
}

type Ids = string[] | null;

/** Los insumos que hoy se le compran a un proveedor, en cualquier presentación. */
async function insumosDelProveedor(cliente: Cliente, proveedor: string | null): Promise<Ids> {
  if (!proveedor) return null;
  const uniones = await todas<{ formas_de_compra: { insumo_id: string } }>((desde, hasta) =>
    cliente
      .from('proveedores_de_formas')
      .select('formas_de_compra!inner(insumo_id)')
      .eq('proveedor_id', proveedor)
      .eq('activo', true)
      .order('id')
      .range(desde, hasta),
  );
  return [...new Set(uniones.map((u) => u.formas_de_compra.insumo_id))];
}

/** Los ids a los que se limita la lista por proveedor y por precio; null si no se limita. */
async function idsDeLaLista(cliente: Cliente, filtros: FiltrosDeInsumos): Promise<Ids> {
  const delProveedor = await insumosDelProveedor(cliente, filtros.proveedor);
  if (!filtros.sinPrecio) return delProveedor;
  const sinPrecio = await idsSinPrecioEnRecetas(cliente);
  return delProveedor ? sinPrecio.filter((id) => delProveedor.includes(id)) : sinPrecio;
}

/** El costo de hoy de estos insumos, que calcula la base, por id. */
async function costosDe(cliente: Cliente, ids: string[]): Promise<Map<string, CostoDeInsumo>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await cliente.rpc('costo_de_insumos').in('insumo_id', ids);
  if (error) throw new Error(`No pudimos calcular el costo de los insumos: ${error.message}`);
  return new Map(
    data.map((fila) => [fila.insumo_id, { ...fila, origen: fila.origen as OrigenDelCosto }]),
  );
}

async function conCosto<T extends { id: string }>(cliente: Cliente, filas: T[]) {
  const costos = await costosDe(
    cliente,
    filas.map((fila) => fila.id),
  );
  return filas.map((fila) => {
    const { costo_por_unidad, origen, fecha_origen } = costos.get(fila.id) ?? SIN_COSTO;
    return { ...fila, costo_por_unidad, origen, fecha_origen };
  });
}

/** Cada fila con en cuantas recetas esta su insumo. */
async function conRecetas(cliente: Cliente, filas: FilaDeInsumo[]): Promise<FilaDeLaLista[]> {
  const renglones = await renglonesDeReceta(
    cliente,
    filas.map((f) => f.id),
  );
  const conteo = recetasPorInsumo(renglones);
  return filas.map((f) => ({ ...f, recetas: conteo.get(f.id) ?? 0 }));
}

async function contar(cliente: Cliente, filtros: FiltrosDeInsumos, ids: Ids): Promise<number> {
  const consulta = cliente.from('insumos').select('id', { count: 'exact', head: true });
  const { count, error } = await filtrar(consulta, filtros, ids);
  if (error) throw new Error(`No pudimos contar los insumos: ${error.message}`);
  return count ?? 0;
}

/** Una pagina de insumos del local, por nombre, con su costo. Solo los lee el admin activo. */
export async function listarInsumos(
  cliente: Cliente,
  filtros: FiltrosDeInsumos,
): Promise<ListaDeInsumos> {
  const ids = await idsDeLaLista(cliente, filtros);
  const total = await contar(cliente, filtros, ids);
  const pagina = Math.min(filtros.pagina, cantidadDePaginas(total));
  const desde = (pagina - 1) * POR_PAGINA;
  const { data, error } = await filtrar(cliente.from('insumos').select(COLUMNAS), filtros, ids)
    .order('nombre')
    .order('id')
    .range(desde, desde + POR_PAGINA - 1);
  if (error) throw new Error(`No pudimos leer los insumos: ${error.message}`);
  return { filas: await conRecetas(cliente, await conCosto(cliente, data)), total, pagina };
}

type UnionLeida = {
  id: string;
  proveedor_id: string;
  precio_referencia_centavos: number | null;
  activo: boolean;
  proveedores: { nombre: string } | null;
};

// Primero los que lo venden hoy, por nombre.
const proveedoresDe = (uniones: UnionLeida[]): ProveedorDeLaForma[] =>
  uniones
    .map((u) => ({
      unionId: u.id,
      proveedorId: u.proveedor_id,
      proveedor: u.proveedores?.nombre ?? '',
      referenciaCentavos: u.precio_referencia_centavos,
      activo: u.activo,
    }))
    .sort((a, b) => Number(b.activo) - Number(a.activo) || a.proveedor.localeCompare(b.proveedor));

async function formasDe(cliente: Cliente, insumoId: string): Promise<FormaDeCompra[]> {
  const { data, error } = await cliente
    .from('formas_de_compra')
    .select(
      'id, como_se_compra, contenido, activo, proveedores_de_formas(id, proveedor_id, precio_referencia_centavos, activo, proveedores(nombre))',
    )
    .eq('insumo_id', insumoId)
    .order('activo', { ascending: false })
    .order('fecha_creacion');
  if (error) throw new Error(`No pudimos leer las formas de compra: ${error.message}`);
  return data.map(({ proveedores_de_formas, ...forma }) => ({
    ...forma,
    proveedores: proveedoresDe(proveedores_de_formas as UnionLeida[]),
  }));
}

/** La ficha de un insumo. Un id mal escrito no es un error: no hay insumo y la pantalla da 404. */
export async function insumoPorId(cliente: Cliente, id: string): Promise<Insumo | null> {
  if (!UUID.test(id)) return null;
  const { data, error } = await cliente
    .from('insumos')
    .select(`${COLUMNAS}, observaciones`)
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(`No pudimos leer el insumo: ${error.message}`);
  if (!data) return null;
  const [conSuCosto] = await conCosto(cliente, [data]);
  return { ...conSuCosto!, formas: await formasDe(cliente, id) };
}

/** El nombre de un insumo del local que se llama igual, sin importar mayusculas. */
export async function nombreDeInsumoRepetido(
  cliente: Cliente,
  nombre: string,
): Promise<string | null> {
  const buscado = nombre.trim().toLowerCase();
  const { data, error } = await cliente
    .from('insumos')
    .select('nombre')
    .ilike('nombre', escapado(nombre.trim()))
    .limit(20);
  if (error) throw new Error(`No pudimos revisar el nombre: ${error.message}`);
  return data.find((fila) => fila.nombre.toLowerCase() === buscado)?.nombre ?? null;
}

export type ProveedorParaElegir = { id: string; nombre: string };

/** Los proveedores activos para elegir en una forma de compra, y el que ya tenia al editarla. */
export async function proveedoresParaElegir(
  cliente: Cliente,
  actual: string | null,
): Promise<ProveedorParaElegir[]> {
  const filtro = actual && UUID.test(actual) ? `activo.eq.true,id.eq.${actual}` : 'activo.eq.true';
  const { data, error } = await cliente
    .from('proveedores')
    .select('id, nombre')
    .or(filtro)
    .order('nombre')
    .limit(1000);
  if (error) throw new Error(`No pudimos leer los proveedores: ${error.message}`);
  return data;
}

export type InsumoParaElegir = { id: string; nombre: string };

/** Los insumos activos para filtrar Proveedores; el elegido aparece aunque se haya desactivado. */
export async function insumosParaElegir(
  cliente: Cliente,
  actual: string | null,
): Promise<InsumoParaElegir[]> {
  const filtro = actual && UUID.test(actual) ? `activo.eq.true,id.eq.${actual}` : 'activo.eq.true';
  const { data, error } = await cliente
    .from('insumos')
    .select('id, nombre')
    .or(filtro)
    .order('nombre')
    .limit(1000);
  if (error) throw new Error(`No pudimos leer los insumos: ${error.message}`);
  return data;
}
