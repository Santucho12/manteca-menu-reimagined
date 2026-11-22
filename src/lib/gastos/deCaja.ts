/**
 * Un gasto es de la caja si salió de un cierre o si se anotó en el turno, aunque todavía no tenga su
 * cierre (Santiago, 2026-11-21, pedido 105).
 */
export const esDeCaja = (gasto: { cierre_id: string | null; anotado_en_el_turno?: boolean }) =>
  gasto.cierre_id !== null || gasto.anotado_en_el_turno === true;

/** El mismo criterio como filtro de PostgREST, para las listas y los totales. */
export const FILTRO_DE_CAJA = 'cierre_id.not.is.null,anotado_en_el_turno.eq.true';

type DeCaja = {
  cierre_id: string | null;
  anotado_en_el_turno?: boolean;
  turno?: number | null;
  fecha?: string | null;
};

/** "De caja · Mediodía 21/11"; los de antes de que se guardara el turno, solo "De caja". */
export function marcaDeCaja(gasto: DeCaja): string | null {
  if (!esDeCaja(gasto)) return null;
  if (!gasto.turno || !gasto.fecha) return 'De caja';
  const [, mes, dia] = gasto.fecha.split('-');
  return `De caja · ${gasto.turno === 1 ? 'Mediodía' : 'Noche'} ${dia}/${mes}`;
}
