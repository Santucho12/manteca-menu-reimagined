import { formatearPesos } from '../plata';
import type { DatosDePago, MedioDePago } from './esquemas';
import { nombreDelGasto } from './filas';
import type { ProximoPago } from './fijos';
import { sumarDias } from '../reportes/periodos';
import { nombreDeFrecuencia } from './pantalla';
import { montoParaEditar } from './plata';
import type { Frecuencia } from './vencimientos';

/** Una fila de pagos_pendientes(): lo por pagar vigente y sin pago. */
export type Pendiente = {
  id: string;
  vencimiento: string;
  descripcion: string | null;
  monto_centavos: number;
  medio_de_pago: MedioDePago | null;
  recurrente_id: string | null;
  categoria: string;
  proveedor: string | null;
  frecuencia: Frecuencia | null;
  /** La compra que lo dejó por pagar, si vino de una compra con lo que vino. */
  compra_id?: string | null;
  /** De una compra: la factura y algunos artículos (pedido 205). */
  productos?: string | null;
  /** El número de factura, si ya lo tenía (pedido 219). */
  comprobante?: string | null;
  proveedor_id?: string | null;
  /** Lo que se le puede usar del saldo a favor de su proveedor, por notas de crédito (pedido 220). */
  saldo_a_favor?: number;
  /** Lo que no, por ser la nota de crédito de esta misma compra (pedido 233). */
  saldo_de_su_nota?: number;
  /** Pagado en parte: de cuánto era lo primero (pedido 227). */
  original_centavos?: number | null;
};

/** Una fila de Próximos pagos: lo ya cargado por pagar, o el próximo pago de un fijo. */
export type ItemPorPagar = {
  clave: string;
  /** Null: es el próximo pago de un fijo, que todavía no tiene su por pagar. */
  porPagarId: string | null;
  fijoId: string | null;
  /** El vencimiento de un fijo, para pagarlo antes de que venza. */
  vencimiento: string;
  nombre: string;
  detalle: string;
  /** Cada cuanto se repite, si es de un fijo. */
  frecuencia: Frecuencia | null;
  fecha: string;
  montoCentavos: number;
  medio: MedioDePago | null;
  /** De una compra: se paga por lo que vino y «No se paga» la anula entera. */
  compraId: string | null;
  /** Un fijo pausado: va al final de Gastos fijos, sin fecha ni pago (pedido 171). */
  pausado?: boolean;
  /** Quitado con «No se paga» en los últimos 30 días: se ofrece Volver a por pagar (pedido 172). */
  quitado?: boolean;
  /** De una compra: la factura y algunos artículos, debajo del nombre (pedido 205). */
  productos?: string | null;
  comprobante?: string | null;
  /** Lo que se puede usar del saldo a favor del proveedor al pagarlo (pedido 220). */
  saldoAFavorCentavos?: number;
  /** A favor por la nota de crédito de esta misma compra: queda para las otras (pedido 233). */
  saldoDeSuNotaCentavos?: number;
  /** Pagado en parte: «Faltan $X de $Y» (pedido 227). */
  parcial?: string | null;
};

const detalleDe = (pendiente: Pendiente) =>
  pendiente.frecuencia
    ? nombreDeFrecuencia(pendiente.frecuencia)
    : [pendiente.categoria, pendiente.proveedor].filter(Boolean).join(' · ');

const parcialDe = (p: Pendiente) =>
  p.original_centavos
    ? `Faltan ${formatearPesos(p.monto_centavos)} de ${formatearPesos(p.original_centavos)}`
    : null;

const saldosDe = (p: Pendiente) => ({
  saldoAFavorCentavos: p.saldo_a_favor ?? 0,
  saldoDeSuNotaCentavos: p.saldo_de_su_nota ?? 0,
});

function deLoCargado(pendiente: Pendiente): ItemPorPagar {
  const parcial = parcialDe(pendiente);
  return {
    parcial,
    clave: pendiente.id,
    porPagarId: pendiente.id,
    fijoId: pendiente.recurrente_id,
    vencimiento: pendiente.vencimiento,
    nombre: nombreDelGasto(pendiente),
    detalle: [parcial, pendiente.productos || detalleDe(pendiente)].filter(Boolean).join(' · '),
    productos: pendiente.productos ?? null,
    frecuencia: pendiente.frecuencia,
    fecha: pendiente.vencimiento,
    montoCentavos: pendiente.monto_centavos,
    medio: pendiente.medio_de_pago,
    compraId: pendiente.compra_id ?? null,
    comprobante: pendiente.comprobante ?? null,
    ...saldosDe(pendiente),
  };
}

function deUnFijo(proximo: ProximoPago): ItemPorPagar {
  return {
    clave: `${proximo.id}|${proximo.fecha}`,
    porPagarId: null,
    fijoId: proximo.id,
    vencimiento: proximo.fecha,
    nombre: proximo.nombre,
    detalle: nombreDeFrecuencia(proximo.frecuencia),
    frecuencia: proximo.frecuencia,
    fecha: proximo.fecha,
    montoCentavos: proximo.montoCentavos,
    medio: proximo.medio,
    compraId: null,
  };
}

/** Lo quitado con «No se paga»: va al final de su vista, con Volver a por pagar (pedido 172). */
export const itemsQuitados = (quitados: Pendiente[]): ItemPorPagar[] =>
  quitados.map((pendiente) => ({ ...deLoCargado(pendiente), quitado: true }));

/** Lo por pagar y los próximos pagos de los fijos, juntos: lo vencido primero. */
export function itemsPorPagar(pendientes: Pendiente[], proximos: ProximoPago[]): ItemPorPagar[] {
  return [...pendientes.map(deLoCargado), ...proximos.map(deUnFijo)].sort(
    (a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre, 'es'),
  );
}

/** Los vencimientos de fijos que ya tienen su por pagar: el próximo pago los saltea. */
export function tomadosDe(filas: { recurrente_id: string; vencimiento: string }[]): Set<string> {
  return new Set(filas.map((fila) => `${fila.recurrente_id}|${fila.vencimiento}`));
}

/**
 * Lo que la ventana de Pagado trae ya completo: hoy, el monto y el medio anotados. Sin medio,
 * queda vacío para que lo elija quien paga: el esquema lo pide al guardar.
 */
export function pagoInicial(item: ItemPorPagar, hoy: string, clave: string): DatosDePago {
  const cual = item.porPagarId
    ? { porPagarId: item.porPagarId }
    : { fijoId: item.fijoId!, vencimiento: item.vencimiento };
  return {
    ...cual,
    fecha: hoy,
    monto: montoParaEditar(item.montoCentavos),
    medioDePago: (item.medio ?? '') as DatosDePago['medioDePago'],
    comprobante: item.comprobante ?? '',
    clave,
  };
}

/** El pago que pidio un enlace: su clave, que es la de la fila ("fijo|vencimiento" o el id). */
export function esElPagoPedido(item: ItemPorPagar, pagar: string | undefined): boolean {
  if (pagar === undefined) return false;
  const delFijo = item.fijoId !== null && pagar === `${item.fijoId}|${item.vencimiento}`;
  return pagar === item.clave || delFijo;
}

const DIAS_DE_ADELANTO = 30;

/** Lo vencido y lo que vence de hoy a tantos dias; con null, todo lo que viene. */
export function dentroDeLosProximos<T extends { fecha: string }>(
  items: T[],
  hoy: string,
  dias: number | null = DIAS_DE_ADELANTO,
): T[] {
  if (dias === null) return items;
  const hasta = sumarDias(hoy, dias);
  return items.filter((item) => item.fecha <= hasta);
}
