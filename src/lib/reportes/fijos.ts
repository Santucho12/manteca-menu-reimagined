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
