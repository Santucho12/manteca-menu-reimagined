import { formatearPesos } from '../plata';
import type { TonoDeLaRegla } from '../panel/tonosDeLaRegla';
import { sumarDias } from '../reportes/periodos';
import type { FilaDeRecurrente } from './consultas';
import type { TipoDeCarga } from './escritura';
import { quedaPorPagar } from './esquemas';
import { faltaPagarEsteMes, proximosPagos } from './fijos';
import { nombreDelMes } from './meses';
import { nombreDelGasto } from './filas';
import { nombreDeFrecuencia, type TipoDeGasto } from './pantalla';
import { centavosDeMonto } from './plata';
import type { ResumenDeCategoria } from './porCategoria';
import {
  dentroDeLosProximos,
  esElPagoPedido,
  itemsPorPagar,
  itemsQuitados,
  type ItemPorPagar,
  type Pendiente,
} from './porPagar';

type Entrada = {
  recurrentes: FilaDeRecurrente[];
  porPagar: Pendiente[];
  /** Lo quitado con «No se paga» en los últimos 30 días (pedido 172). */
  quitados?: Pendiente[];
  /** Vencimientos de fijos que ya tienen su por pagar: el próximo pago los saltea. */
  tomados: Set<string>;
  hoy: string;
};

export type ProximosDelTablero = {
  /** Lo vencido y lo que vence en los próximos 30 días, del más cercano al más lejano. */
  items: ItemPorPagar[];
  totalCentavos: number;
  faltaEsteMesCentavos: number;
  vencidos: number;
  activos: number;
  pausados: FilaDeRecurrente[];
};

const suma = (items: ItemPorPagar[]) => items.reduce((total, i) => total + i.montoCentavos, 0);

/** Lo por pagar y el próximo pago de cada fijo activo, con lo que suman y lo ya vencido. */
export function proximosDelTablero({
  recurrentes,
  porPagar,
  tomados,
  hoy,
}: Entrada): ProximosDelTablero {
  const todos = itemsPorPagar(porPagar, proximosPagos(recurrentes, hoy, tomados));
  const items = dentroDeLosProximos(todos, hoy);
  return {
    items,
    totalCentavos: suma(items),
    faltaEsteMesCentavos: faltaPagarEsteMes(todos, hoy),
    vencidos: items.filter((i) => i.fecha < hoy).length,
    activos: recurrentes.filter((r) => r.activo).length,
    pausados: recurrentes.filter((r) => !r.activo),
  };
}

const DIAS_DE_AVISO = 3;

/** Rojo lo que ya venció, naranja lo que vence en tres días y violeta lo que viene después. */
export function tonoDeVencimiento(fecha: string, hoy: string): TonoDeLaRegla {
  if (fecha < hoy) return 'mal';
  return fecha <= sumarDias(hoy, DIAS_DE_AVISO) ? 'naranja' : 'violeta';
}

const MINIMO = 4;

/** El largo de la barra de una categoría, en por ciento de la que más suma; nunca invisible. */
export function anchoDeBarra(totalCentavos: number, maximoCentavos: number): number {
  if (maximoCentavos <= 0) return 0;
  return Math.max(MINIMO, Math.round((totalCentavos * 100) / maximoCentavos));
}

export type VistasDePorPagar = {
  porVencer: ItemPorPagar[];
  fijos: ItemPorPagar[];
  otros: ItemPorPagar[];
};

// Un fijo pausado no tiene próximo pago: va al final de Gastos fijos, sin fecha (pedido 171).
const pausadoComoFila = (fijo: FilaDeRecurrente): ItemPorPagar => ({
  clave: `pausado|${fijo.id}`,
  porPagarId: null,
  fijoId: fijo.id,
  vencimiento: '',
  nombre: nombreDelGasto(fijo),
  detalle: nombreDeFrecuencia(fijo.frecuencia),
  frecuencia: fijo.frecuencia,
  fecha: '',
  montoCentavos: fijo.monto_centavos,
  medio: fijo.medio_de_pago,
  compraId: null,
  pausado: true,
});

/**
 * Las tres vistas de Próximos pagos (pedido 171): lo vencido y lo de los próximos 30 días; todo lo
 * de los fijos, con los pausados al final; y lo demás por pagar, sin límite de días.
 */
export function vistasDePorPagar(entrada: Entrada): VistasDePorPagar {
  const { recurrentes, porPagar, quitados = [], tomados, hoy } = entrada;
  const todos = itemsPorPagar(porPagar, proximosPagos(recurrentes, hoy, tomados));
  const sacados = itemsQuitados(quitados);
  const pausados = recurrentes.filter((r) => !r.activo).map(pausadoComoFila);
  const deFijo = (item: ItemPorPagar) => item.fijoId !== null;
  return {
    porVencer: dentroDeLosProximos(todos, hoy),
    fijos: [...todos.filter(deFijo), ...sacados.filter(deFijo), ...pausados],
    otros: [...todos.filter((i) => !deFijo(i)), ...sacados.filter((i) => !deFijo(i))],
  };
}

/** La tabla donde está el pago que pide un enlace: lo de más de 30 días no va en Por vencer. */
export function vistaDelPago(
  vistas: VistasDePorPagar,
  pagar: string | undefined,
): 'por-vencer' | 'fijos' | 'otros' {
  const esta = (items: ItemPorPagar[]) => items.some((i) => esElPagoPedido(i, pagar));
  if (esta(vistas.porVencer)) return 'por-vencer';
  if (esta(vistas.fijos)) return 'fijos';
  return esta(vistas.otros) ? 'otros' : 'por-vencer';
}

type Preguntas = { seRepite: string; yaPagado: string };

/** Qué deja anotado una carga: un fijo si se repite; si no, un gasto pagado o algo por pagar. */
export function tipoDeLaCarga(datos: Preguntas): TipoDeCarga {
  if (datos.seRepite !== 'no') return 'fijo';
  return quedaPorPagar(datos) ? 'porPagar' : 'gasto';
}

const TITULOS: Record<TipoDeCarga, string> = {
  gasto: 'Gasto pagado',
  porPagar: 'Queda por pagar',
  fijo: 'Gasto fijo',
};

/** El resumen al costado de la carga: qué va a quedar y el monto, si ya se lee bien. */
export function resumenDeLaCarga(datos: Preguntas & { monto: string }) {
  const tipo = tipoDeLaCarga(datos);
  return { tipo, titulo: TITULOS[tipo], montoCentavos: centavosDeMonto(datos.monto) ?? null };
}

/** En el resumen del gasto: el saldo a favor usado y lo que se pagó de verdad (pedido 225). */
export function saldoDelResumen(
  montoCentavos: number | null,
  creditoUsadoCentavos: number,
): { usado: string; pagado: string } | null {
  if (montoCentavos === null || creditoUsadoCentavos <= 0) return null;
  return {
    usado: `−${formatearPesos(creditoUsadoCentavos)}`,
    pagado: formatearPesos(montoCentavos - creditoUsadoCentavos),
  };
}

const SOLO: Record<TipoDeGasto, string> = {
  fijos: 'solo los fijos',
  caja: 'solo los de caja',
  mercaderia: 'solo la mercadería',
};

/** El título de lo pagado arriba de todo: sigue el tipo de Pagados, y lo dice. */
export const etiquetaDelPagado = (mes: string, tipo: TipoDeGasto | null) =>
  `Pagado en ${nombreDelMes(mes)}${tipo ? ` · ${SOLO[tipo]}` : ''}`;

/** Lo pagado en el mes, de todas las categorías juntas: las notas de crédito, aparte (pedido 223). */
export function totalDelResumen(resumen: ResumenDeCategoria[]) {
  return {
    totalCentavos: resumen.reduce((total, c) => total + c.totalCentavos, 0),
    cantidad: resumen.reduce((total, c) => total + c.cantidad, 0),
    notas: resumen.reduce((total, c) => total + c.notas, 0),
  };
}

/** Rojo si hay algo vencido, naranja si falta pagar algo este mes, verde si no falta nada. */
export function tonoDeLoQueFalta(faltaCentavos: number, vencidos: number): TonoDeLaRegla {
  if (vencidos > 0) return 'mal';
  return faltaCentavos > 0 ? 'naranja' : 'bien';
}
