import { formatearPesos } from '../plata';
import { parteDelTotal } from './ventas';

/** Lo que devuelve reporte_gastos_fijos. */
export type FijosLeidos = { fijos_centavos: number; variables_centavos: number };

export type ParaCubrir =
  { tipo: 'monto'; centavos: number } | { tipo: 'no_alcanza' } | { tipo: 'sin_calcular' };

/** a × b / c redondeado al entero, sin perder precisión con montos grandes. */
function multiplicarYDividir(a: number, b: number, c: number): number {
  const numerador = BigInt(a) * BigInt(b);
  const divisor = BigInt(c);
  return Number((numerador * 2n + divisor) / (2n * divisor));
}

/**
 * Cuánto hay que vender para cubrir los fijos, si los variables crecen con lo vendido:
 * fijos / (1 − variables / ventas) = fijos × ventas / (ventas − variables).
 */
export function ventasParaCubrir(fijos: number, variables: number, ventas: number): ParaCubrir {
  if (ventas <= 0 || fijos <= 0) return { tipo: 'sin_calcular' };
  if (variables >= ventas) return { tipo: 'no_alcanza' };
  return { tipo: 'monto', centavos: multiplicarYDividir(fijos, ventas, ventas - variables) };
}

/** El número de lo que hay que vender, o por qué no hay. */
export function textoParaCubrir(p: ParaCubrir): string {
  if (p.tipo === 'monto') return formatearPesos(p.centavos);
  return p.tipo === 'no_alcanza' ? 'No alcanza' : 'Sin calcular';
}

const NOTAS: Record<ParaCubrir['tipo'], string> = {
  monto: 'Vendiendo esto, lo que queda después de los variables paga los fijos del período.',
  no_alcanza: 'Con estos gastos variables, vender más no alcanza a cubrir los fijos.',
  sin_calcular: 'Hace falta que haya ventas y gastos fijos pagados en el período.',
};

export const notaParaCubrir = (p: ParaCubrir) => NOTAS[p.tipo];

/** Fijos, variables, la parte fija de los gastos y lo que hay que vender para cubrirlos. */
export function fijosYVariables(leidos: FijosLeidos, ventasCentavos: number) {
  const fijosCentavos = leidos.fijos_centavos;
  const variablesCentavos = leidos.variables_centavos;
  const gastosCentavos = fijosCentavos + variablesCentavos;
  return {
    fijosCentavos,
    variablesCentavos,
    gastosCentavos,
    parteFija: parteDelTotal(fijosCentavos, gastosCentavos),
    paraCubrir: ventasParaCubrir(fijosCentavos, variablesCentavos, ventasCentavos),
  };
}
