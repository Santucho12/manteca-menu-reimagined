import { fechaParaMostrar } from './pantalla';
import type { ItemPorPagar } from './porPagar';

/**
 * El monto de un gasto de una compra con lo que vino sale de los artículos: no se cambia a mano,
 * ni en su ficha ni al pagar lo por pagar (revisión de Gastos, Santiago, 2026-11-28).
 */
export function ayudaDelMonto({ deCaja, deCompra }: { deCaja: boolean; deCompra: boolean }) {
  if (deCaja) return 'Salió de un cierre: se corrige anulando el cierre.';
  if (deCompra) return 'Sale de la compra: para corregirlo, editá la compra.';
  return undefined;
}

/** «Marcar como pago» paga todo (pedido 227): anotar menos no deja el resto por pagar. */
export const ayudaDelMontoDelPago = (item: Pick<ItemPorPagar, 'compraId'>) =>
  item.compraId
    ? 'Es una compra: el monto sale de ella y no se cambia acá.'
    : 'Si anotás menos, se da por pagado entero.';

export const tituloDeNoSePaga = (item: Pick<ItemPorPagar, 'nombre'>, deCompra: boolean) =>
  `No se paga: ${item.nombre}${deCompra ? '. Se anula la compra entera' : ''}`;

/**
 * Qué anula «No se paga»: lo por pagar suelto, o la compra entera (lo que vino y su por pagar,
 * con los insumos al precio anterior), que es lo que acepta la base.
 */
export function noSePaga(
  item: Pick<ItemPorPagar, 'compraId' | 'porPagarId' | 'fijoId' | 'fecha'>,
  hoy: string,
) {
  // Un fijo editado antes de vencer ya quedó cargado, pero se quita recién cuando vence (pedido 185).
  if (item.fijoId && item.fecha > hoy) return null;
  if (item.compraId) return { id: item.compraId, deCompra: true };
  return item.porPagarId ? { id: item.porPagarId, deCompra: false } : null;
}

/** Un fijo que no venció no tiene por pagar que quitar: se explica en el botón (pedido 181). */
export const porQueNoSePagaTodavia = ({ fecha }: Pick<ItemPorPagar, 'fecha'>) =>
  `Todavía no se puede marcar «No se paga»: es un gasto fijo que vence el ${fechaParaMostrar(fecha)}. Se habilita ese día.`;
