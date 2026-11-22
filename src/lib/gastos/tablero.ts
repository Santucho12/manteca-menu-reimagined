import type { TonoDeLaRegla } from '../panel/tonosDeLaRegla';
import { sumarDias } from '../reportes/periodos';
import type { FilaDeRecurrente } from './consultas';
import type { TipoDeCarga } from './escritura';
import { quedaPorPagar } from './esquemas';
import { faltaPagarEsteMes, proximosPagos } from './fijos';
import { centavosDeMonto } from './plata';
import type { ResumenDeCategoria } from './porCategoria';
import { dentroDeLosProximos, itemsPorPagar, type ItemPorPagar, type Pendiente } from './porPagar';

type Entrada = {
  recurrentes: FilaDeRecurrente[];
  porPagar: Pendiente[];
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

export type FilaDeFijo = { fijo: FilaDeRecurrente; proximo: string | null };

/** Cada fijo con su próximo pago: los activos del más cercano al más lejano; los pausados, al final. */
export function fijosDelTablero(
  recurrentes: FilaDeRecurrente[],
  hoy: string,
  tomados: Set<string>,
): FilaDeFijo[] {
  const porId = new Map(recurrentes.map((r) => [r.id, r]));
  const activos = proximosPagos(recurrentes, hoy, tomados).map((p) => ({
    fijo: porId.get(p.id)!,
    proximo: p.fecha,
  }));
  const pausados = recurrentes.filter((r) => !r.activo).map((fijo) => ({ fijo, proximo: null }));
  return [...activos, ...pausados];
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

/** Lo pagado en el mes, de todas las categorías juntas. */
export function totalDelResumen(resumen: ResumenDeCategoria[]) {
  return {
    totalCentavos: resumen.reduce((total, c) => total + c.totalCentavos, 0),
    cantidad: resumen.reduce((total, c) => total + c.cantidad, 0),
  };
}

/** Rojo si hay algo vencido, naranja si falta pagar algo este mes, verde si no falta nada. */
export function tonoDeLoQueFalta(faltaCentavos: number, vencidos: number): TonoDeLaRegla {
  if (vencidos > 0) return 'mal';
  return faltaCentavos > 0 ? 'naranja' : 'bien';
}
