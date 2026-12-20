import { claveDePrecio, type UltimoPagado } from '../materia-prima/precios';
import type { Cliente } from '../supabase/cliente';
import { todas } from '../supabase/todas';
export type { UltimoPagado } from '../materia-prima/precios';

type Unidad = 'g' | 'ml' | 'unidad';
/** Una forma de compra tal como se le compra a un proveedor: con su precio. */
export type FormaParaComprar = {
  id: string;
  proveedorId: string;
  insumo: string;
  unidad: Unidad;
  comoSeCompra: string;
  contenido: number;
  ultimoPrecioCentavos: number | null;
  referenciaCentavos: number | null;
};

type Pagado = {
  forma_de_compra_id: string;
  precio_unitario_centavos: number;
  compra_id: string;
  compras: { fecha: string; proveedor_id: string };
};
type UnionDeLaBase = {
  proveedor_id: string;
  precio_referencia_centavos: number | null;
  formas_de_compra: {
    id: string;
    como_se_compra: string;
    contenido: number;
    insumos: { nombre: string; unidad_de_uso: Unidad; activo: boolean };
  };
};

const COLUMNAS_DE_UNION =
  'proveedor_id, precio_referencia_centavos, formas_de_compra!inner(id, como_se_compra, contenido, activo, insumos!inner(nombre, unidad_de_uso, activo))';

/** Por forma y proveedor, el precio de la compra mas reciente. */
function masRecientes(filas: Pagado[]): Map<string, UltimoPagado> {
  const porClave = new Map<string, UltimoPagado>();
  for (const r of filas) {
    const clave = claveDePrecio(r.forma_de_compra_id, r.compras.proveedor_id);
    const ya = porClave.get(clave);
    if (!ya || r.compras.fecha > ya.fecha) {
      const { precio_unitario_centavos: precioCentavos, compra_id: compraId } = r;
      porClave.set(clave, { precioCentavos, fecha: r.compras.fecha, compraId });
    }
  }
  return porClave;
}

/**
 * Lo ultimo pagado por cada forma a cada proveedor, de compras recibidas y no anuladas. Una
 * bonificacion ($0) no cuenta. La clave es claveDePrecio(forma, proveedor).
 */
export async function ultimosPrecios(cliente: Cliente): Promise<Map<string, UltimoPagado>> {
  const pagados = await todas<Pagado>((desde, hasta) =>
    cliente
      .from('renglones_de_compra')
      .select(
        'forma_de_compra_id, precio_unitario_centavos, compra_id, compras!inner(fecha, estado, anulado, proveedor_id)',
      )
      .gt('precio_unitario_centavos', 0)
      .eq('compras.estado', 'recibida')
      .eq('compras.anulado', false)
      .order('fecha_creacion', { ascending: false })
      .order('id')
      .range(desde, hasta),
  );
  return masRecientes(pagados);
}

function formaDe(u: UnionDeLaBase, precios: Map<string, UltimoPagado>): FormaParaComprar {
  const f = u.formas_de_compra;
  return {
    id: f.id,
    proveedorId: u.proveedor_id,
    // Lo de una compra cuyo insumo se desactivó se sigue viendo al editarla.
    insumo: f.insumos.activo ? f.insumos.nombre : `${f.insumos.nombre} (desactivado)`,
    unidad: f.insumos.unidad_de_uso,
    comoSeCompra: f.como_se_compra,
    contenido: f.contenido,
    ultimoPrecioCentavos: precios.get(claveDePrecio(f.id, u.proveedor_id))?.precioCentavos ?? null,
    referenciaCentavos: u.precio_referencia_centavos,
  };
}

const activas = (cliente: Cliente) =>
  todas<UnionDeLaBase>((desde, hasta) =>
    cliente
      .from('proveedores_de_formas')
      .select(COLUMNAS_DE_UNION)
      .eq('activo', true)
      .eq('formas_de_compra.activo', true)
      .eq('formas_de_compra.insumos.activo', true)
      .order('id')
      .range(desde, hasta),
  );

/** Las de la compra que se edita, esten o no activas (Santiago, 2026-12-10). */
async function deLaCompra(cliente: Cliente, ids: string[]): Promise<UnionDeLaBase[]> {
  if (ids.length === 0) return [];
  const { data, error } = await cliente
    .from('proveedores_de_formas')
    .select(COLUMNAS_DE_UNION)
    .in('forma_de_compra_id', ids);
  if (error) throw new Error(`No pudimos leer las formas de compra: ${error.message}`);
  return data as unknown as UnionDeLaBase[];
}

/**
 * Lo que se le compra a cada proveedor, con su ultimo precio, para una compra o un pedido. Al
 * editar una compra, `tambien` suma sus formas aunque se hayan desactivado.
 */
export async function formasParaComprar(
  cliente: Cliente,
  tambien: string[] = [],
): Promise<FormaParaComprar[]> {
  const [uno, dos, precios] = await Promise.all([
    activas(cliente),
    deLaCompra(cliente, tambien),
    ultimosPrecios(cliente),
  ]);
  const uniones = [...uno, ...dos];
  const unicas = new Map(uniones.map((u) => [`${u.formas_de_compra.id}:${u.proveedor_id}`, u]));
  return [...unicas.values()]
    .map((u) => formaDe(u, precios))
    .sort((a, b) => a.insumo.localeCompare(b.insumo, 'es'));
}
