import type { Cliente } from '../supabase/cliente';
import type { Aparte, NombreDeLaDiferencia } from './diferencia';
import { compraPorId, renglonDe, type DetalleDeLaBase, type RenglonDeLaCompra } from './consultas';

/** Lo que vino en un gasto de Mercadería (pedido 118). */
export type DetalleDelGasto = {
  compraId: string;
  factura: string | null;
  otrosCargosCentavos: number;
  totalCentavos: number;
  renglones: RenglonDeLaCompra[];
  /** Lo pagado de más, si se nombró (pedido 190). */
  diferencia: NombreDeLaDiferencia | null;
  /** Lo que vino de más y quedó por pagar aparte, pagado o no (pedido 190). */
  aparte: Aparte[];
};

export type PedidoSinRecibir = {
  id: string;
  /** Cuándo se armó: un pedido no tiene fecha hasta que llega. */
  armado: string;
  renglones: RenglonDeLaCompra[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLUMNAS_DEL_DETALLE =
  'forma_de_compra_id, cantidad_pedida, cantidad, precio_unitario_centavos, subtotal_centavos, ' +
  'formas_de_compra(como_se_compra, insumos(nombre))';

type CompraDelGasto = { compra_id: string | null; pago: { compra_id: string | null } | null };
type PedidoDeLaBase = { id: string; fecha_creacion: string; detalle: DetalleDeLaBase[] };

// La compra del gasto, o la de lo por pagar que el gasto pagó.
async function compraDelGasto(cliente: Cliente, gastoId: string): Promise<string | null> {
  const { data, error } = await cliente
    .from('gastos')
    .select('compra_id, pago:gastos_por_pagar(compra_id)')
    .eq('id', gastoId)
    .maybeSingle();
  if (error) throw new Error(`No pudimos leer el gasto: ${error.message}`);
  const fila = data as unknown as CompraDelGasto | null;
  return fila?.compra_id ?? fila?.pago?.compra_id ?? null;
}

type AparteDeLaBase = {
  monto_centavos: number;
  vencimiento: string;
  pagos: { anulado: boolean }[];
};

/** Lo que quedó por pagar aparte de este pago (pedido 190), del más viejo al más nuevo. */
async function aparteDe(cliente: Cliente, gastoId: string): Promise<Aparte[]> {
  const { data, error } = await cliente
    .from('gastos_por_pagar')
    .select('monto_centavos, vencimiento, pagos:gastos(anulado)')
    .eq('diferencia_de', gastoId)
    .eq('anulado', false)
    .order('fecha_creacion');
  if (error) throw new Error(`No pudimos leer lo que quedó por pagar: ${error.message}`);
  return (data as unknown as AparteDeLaBase[]).map((p) => ({
    montoCentavos: p.monto_centavos,
    pagado: p.pagos.some((pago) => !pago.anulado),
    vencimiento: p.vencimiento,
  }));
}

/** Lo que vino en el gasto: los artículos, los otros cargos y el total. Sin detalle, nada. */
export async function detalleDelGasto(
  cliente: Cliente,
  gastoId: string,
): Promise<DetalleDelGasto | null> {
  if (!UUID.test(gastoId)) return null;
  const compraId = await compraDelGasto(cliente, gastoId);
  const compra = compraId ? await compraPorId(cliente, compraId) : null;
  if (!compra || compra.anulado) return null;
  return {
    compraId: compra.id,
    factura: compra.factura,
    otrosCargosCentavos: compra.otrosCargosCentavos,
    totalCentavos: compra.total_centavos,
    renglones: compra.renglonesDeLaCompra,
    diferencia: compra.diferencia,
    aparte: await aparteDe(cliente, gastoId),
  };
}

/** Los pedidos sin recibir ni anular de un proveedor, el más viejo primero, para su ficha. */
export async function pedidosDelProveedor(
  cliente: Cliente,
  proveedorId: string,
): Promise<PedidoSinRecibir[]> {
  const { data, error } = await cliente
    .from('compras')
    .select(`id, fecha_creacion, detalle:renglones_de_compra(${COLUMNAS_DEL_DETALLE})`)
    .eq('proveedor_id', proveedorId)
    .eq('estado', 'pedida')
    .eq('anulado', false)
    .order('fecha_creacion');
  if (error) throw new Error(`No pudimos leer los pedidos: ${error.message}`);
  return (data as unknown as PedidoDeLaBase[]).map((p) => ({
    id: p.id,
    armado: p.fecha_creacion,
    renglones: p.detalle.map(renglonDe),
  }));
}
