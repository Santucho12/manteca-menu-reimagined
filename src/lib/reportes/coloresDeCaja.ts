import type { Tono } from '@/components/bento/tonos';

// Caja y equipo con más color (Santiago, 2026-11-28, pedido 160).

/** En Dónde no cierra: lo que falta en rojo; lo que sobra en naranja, para distinguirlo. */
export const colorDeLaDiferencia = (montoCentavos: number) =>
  montoCentavos < 0 ? '#f43f5e' : '#f97316';

/** Una cuenta lleva su color solo si hay algo; en cero, gris. */
export const tonoSiHay = (cantidad: number, tono: Tono): Tono => (cantidad ? tono : 'apagado');

/** Con diferencia, en Por turno: cuántos en rojo; ninguno en verde; sin cierres, un guion gris. */
export function conDiferencia(
  cierres: number,
  conDiferencia: number,
): { texto: string; tono: Tono } {
  if (cierres === 0) return { texto: '—', tono: 'apagado' };
  return conDiferencia
    ? { texto: String(conDiferencia), tono: 'mal' }
    : { texto: 'Ninguno', tono: 'bien' };
}
