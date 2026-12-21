import { formatearPesos } from '../plata';
import type { ResultadoDelPeriodo } from '../reportes/resultado';

/** Que parte de lo vendido queda como resultado, en porcentaje entero de 0 a 100. */
export function porcionDelResultado(resultado: ResultadoDelPeriodo): number | null {
  const { ventasCentavos, resultadoCentavos } = resultado;
  if (resultadoCentavos === null || ventasCentavos === 0) return null;
  // Con perdida la barra queda vacia: no hay "menos que nada" que dibujar.
  return Math.max(0, Math.min(100, Math.round((resultadoCentavos * 100) / ventasCentavos)));
}

/** Qué parte de lo vendido queda; con pérdida, cuánto se gastó de más (pedido 243). */
export function textoDeLaPorcion(resultado: ResultadoDelPeriodo): string {
  const { resultadoCentavos } = resultado;
  if (resultadoCentavos !== null && resultadoCentavos < 0) {
    return `Hasta hoy gastaste ${formatearPesos(-resultadoCentavos)} más de lo que vendiste`;
  }
  const porcion = porcionDelResultado(resultado);
  if (porcion === null) return 'Sin calcular';
  return `Después de pagar los gastos, te queda el ${porcion}% de lo que vendiste`;
}

export function textoDeVentasDelMes(cantidad: number): string {
  return `Del 1 a hoy · ${cantidad} ${cantidad === 1 ? 'venta' : 'ventas'}`;
}
