import { formatearPesos } from '../plata';
import type { PuntoDeLaSerie } from './agrupar';

/** Un renglón del cartel: el destacado va en el color del gráfico; el otro, en gris. */
export type LineaDelCartel = { texto: string; destacada: boolean };

/**
 * Lo que dice el cartel al pasar el mouse por un día o un mes: el monto y, en Ventas, cuántas
 * ventas hubo. Lo que todavía no llegó no tiene cartel.
 */
export function lineasDelCartel(
  punto: Pick<PuntoDeLaSerie, 'montoCentavos' | 'cantidad'>,
  conVentas: boolean,
): LineaDelCartel[] {
  if (punto.montoCentavos === null) return [];
  const monto = { texto: `Monto: ${formatearPesos(punto.montoCentavos)}`, destacada: true };
  if (!conVentas) return [monto];
  return [monto, { texto: `Ventas: ${punto.cantidad ?? 0}`, destacada: false }];
}
