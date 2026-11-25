import { formatearPesos } from '../plata';
import { centavosDeCaja } from './esquemas';

/**
 * Lo que queda en la caja se va anotando con el efectivo contado (Santiago, 2026-11-23): si
 * era igual al contado de antes, toma el nuevo; si se lo cambió a mano, queda como está.
 */
export function quedaQueSigue(queda: string, contadoAntes: string, contadoNuevo: string): string {
  return centavosDeCaja(queda) === centavosDeCaja(contadoAntes) ? contadoNuevo : queda;
}

/**
 * Lo que queda distinto de lo contado no es un error (Santiago, 2026-11-23): más es que hubo un
 * ingreso; menos, que se retiró plata o se pagó algo. Igual, o un monto que no se entiende: nada.
 */
export function avisoDeLoQueQueda(contado: string, queda: string): string | null {
  const efectivo = centavosDeCaja(contado);
  const dejado = centavosDeCaja(queda);
  if (efectivo === undefined || dejado === undefined || dejado === efectivo) return null;
  const diferencia = formatearPesos(Math.abs(dejado - efectivo));
  if (dejado > efectivo) {
    return `Pusiste ${diferencia} más que el efectivo contado: quiere decir que hubo un ingreso.`;
  }
  return `Pusiste ${diferencia} menos que el efectivo contado: quiere decir que retiraste plata o pagaste algo.`;
}
