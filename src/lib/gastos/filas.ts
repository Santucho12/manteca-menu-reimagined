import { formatearPesos } from '../plata';
import { marcaDeCaja } from './deCaja';
import type { MedioDePago } from './esquemas';
import { nombreDeFrecuencia, nombreDeMedio } from './pantalla';
import type { Frecuencia } from './vencimientos';

const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

type ConNombre = { descripcion: string | null; categoria: string };

/** Lo que se lee primero: lo que escribió quien lo cargó, o la categoría si no escribió nada. */
export const nombreDelGasto = (gasto: ConNombre) => gasto.descripcion ?? gasto.categoria;

export function detalleDelGasto(
  gasto: ConNombre & {
    proveedor: string | null;
    medio_de_pago: MedioDePago;
    comprobante?: string | null;
  },
): string {
  const categoria = gasto.descripcion ? gasto.categoria : null;
  const factura = gasto.comprobante ? `Factura ${gasto.comprobante}` : null;
  return [categoria, gasto.proveedor, nombreDeMedio(gasto.medio_de_pago), factura]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Lo pagado usando parte del saldo a favor del proveedor: cuánto saldo se usó y cuánto se pagó de
 * verdad (pedido 223). Anulado no dice nada, porque el saldo volvió al proveedor.
 */
export function saldoUsadoDelGasto(gasto: {
  monto_centavos: number;
  credito_usado_centavos: number;
  anulado: boolean;
}): string | null {
  if (gasto.anulado || gasto.credito_usado_centavos <= 0) return null;
  const usado = formatearPesos(gasto.credito_usado_centavos);
  const pagado = formatearPesos(gasto.monto_centavos - gasto.credito_usado_centavos);
  return `Usaste ${usado} de saldo a favor · pagaste ${pagado}`;
}

/**
 * La píldora debajo del monto: corta, cuánto saldo se usó; entera (al pasar el mouse y para el
 * lector de pantalla), también lo que se pagó de verdad (pedido 224).
 */
export function pildoraDelSaldo(gasto: {
  monto_centavos: number;
  credito_usado_centavos: number;
  anulado: boolean;
}): { corto: string; completo: string } | null {
  const completo = saldoUsadoDelGasto(gasto);
  if (!completo) return null;
  return { corto: `−${formatearPesos(gasto.credito_usado_centavos)} de saldo a favor`, completo };
}

/** La mercadería se distingue con su color; anulada, queda apagada como el resto (pedido 180). */
export function vaPintadoDeMercaderia(gasto: { mercaderia: boolean; anulado: boolean }): boolean {
  return gasto.mercaderia && !gasto.anulado;
}

export function marcasDelGasto(gasto: {
  frecuencia: Frecuencia | null;
  cierre_id: string | null;
  turno?: number | null;
  fecha?: string | null;
  anotado_en_el_turno?: boolean;
  anulado: boolean;
  /** Trae lo que vino: una compra de mercadería con su detalle (pedido 118). */
  conDetalle?: boolean;
}): string[] {
  const marcas = [
    gasto.frecuencia ? `Fijo · ${nombreDeFrecuencia(gasto.frecuencia)}` : null,
    marcaDeCaja(gasto),
    gasto.conDetalle ? 'Con detalle' : null,
    gasto.anulado ? 'Anulado' : null,
  ];
  return marcas.filter((marca): marca is string => marca !== null);
}

export function fechaCorta(fecha: string): { dia: string; mes: string } {
  const [, mes, dia] = fecha.split('-').map(Number) as [number, number, number];
  return { dia: String(dia), mes: MESES_CORTOS[mes - 1]! };
}

export type TonoDeMarca = 'violeta' | 'celeste' | 'ambar';

/** Cada frecuencia de un fijo se pinta distinto; el resto de las marcas, en el tono «violeta» (hoy gris). */
export function tonoDeLaMarca(marca: string): TonoDeMarca {
  if (marca === `Fijo · ${nombreDeFrecuencia('bimestral')}`) return 'celeste';
  if (marca === `Fijo · ${nombreDeFrecuencia('anual')}`) return 'ambar';
  return 'violeta';
}
