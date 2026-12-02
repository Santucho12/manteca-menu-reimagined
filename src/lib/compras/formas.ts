import { claveDePrecio, type UltimoPagado } from '../materia-prima/precios';
import type { Cliente } from '../supabase/cliente';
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
  const { data, error } = await cliente
    .from('renglones_de_compra')
    .select(
      'forma_de_compra_id, precio_unitario_centavos, compra_id, compras!inner(fecha, estado, anulado, proveedor_id)',
    )
    .gt('precio_unitario_centavos', 0)
    .eq('compras.estado', 'recibida')
    .eq('compras.anulado', false)
    .order('fecha_creacion', { ascending: false })
    .limit(5000);
  if (error) throw new Error(`No pudimos leer los precios pagados: ${error.message}`);
  return masRecientes(data as unknown as Pagado[]);
}

function formaDe(u: UnionDeLaBase, precios: Map<string, UltimoPagado>): FormaParaComprar {
  const f = u.formas_de_compra;
  return {
    id: f.id,
    proveedorId: u.proveedor_id,
    insumo: f.insumos.nombre,
    unidad: f.insumos.unidad_de_uso,
    comoSeCompra: f.como_se_compra,
    contenido: f.contenido,
    ultimoPrecioCentavos: precios.get(claveDePrecio(f.id, u.proveedor_id))?.precioCentavos ?? null,
    referenciaCentavos: u.precio_referencia_centavos,
  };
}

/** Lo que se le compra a cada proveedor, con su ultimo precio, para una compra o un pedido. */
export async function formasParaComprar(cliente: Cliente): Promise<FormaParaComprar[]> {
  const [respuesta, precios] = await Promise.all([
    cliente
      .from('proveedores_de_formas')
      .select(COLUMNAS_DE_UNION)
      .eq('activo', true)
      .eq('formas_de_compra.activo', true)
      .eq('formas_de_compra.insumos.activo', true)
      .limit(5000),
    ultimosPrecios(cliente),
  ]);
  if (respuesta.error) {
    throw new Error(`No pudimos leer las formas de compra: ${respuesta.error.message}`);
  }
  return (respuesta.data as unknown as UnionDeLaBase[])
    .map((u) => formaDe(u, precios))
    .sort((a, b) => a.insumo.localeCompare(b.insumo, 'es'));
}
