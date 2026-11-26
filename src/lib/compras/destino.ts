/** Lo que dice adónde ir para ver una compra. */
export type CompraParaIr = {
  gastoId: string | null;
  /** El pago de lo que quedó por pagar, si ya se pagó. */
  pagoId: string | null;
  porPagarId: string | null;
  proveedorId: string;
};

/** Cada compra tiene su dirección dentro de Gastos, que lleva a donde se la ve (pedido 118). */
export const enlaceDeLaCompra = (id: string) => `/admin/gastos/compra/${id}`;

/**
 * Sin la sección Compras, una compra se ve en su gasto (o en el pago de lo que quedó por pagar);
 * lo que todavía está por pagar, en Gastos; y un pedido sin recibir, en la ficha del proveedor.
 */
export function destinoDeLaCompra(compra: CompraParaIr): string {
  const gasto = compra.gastoId ?? compra.pagoId;
  if (gasto) return `/admin/gastos/${gasto}`;
  if (compra.porPagarId) return '/admin/gastos';
  return `/admin/proveedores/${compra.proveedorId}`;
}
