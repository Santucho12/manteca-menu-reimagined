/** Lo que hace falta saber de un gasto para decir si se le puede sumar lo que vino. */
export type GastoParaDetallar = {
  anulado: boolean;
  compraId: string | null;
  esMercaderia: boolean;
  /** Un gasto viejo de la caja, de antes de que la caja eligiera la categoría. */
  sinClasificar: boolean;
  /** El pago de algo por pagar que ya trajo lo que vino. */
  pagoConDetalle: boolean;
};

/**
 * Todo gasto de Mercadería sin detalle y sin anular suma lo que vino: el cargado a mano, el de
 * la caja y el pago de algo por pagar (pedido 118). Es la misma regla que `compras_desde_gasto`.
 */
export function sePuedeDetallar(gasto: GastoParaDetallar): boolean {
  const deMercaderia = gasto.esMercaderia || gasto.sinClasificar;
  return deMercaderia && !gasto.anulado && gasto.compraId === null && !gasto.pagoConDetalle;
}
