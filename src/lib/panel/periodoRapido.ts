import { sumarDias } from '../reportes/periodos';

/**
 * Los atajos de los filtros de fecha (Santiago, 2026-11-21): hoy, la semana (los últimos 7 días,
 * como el Control de cierres) y el mes (del 1 a hoy, como Reportes). Lo demás es personalizado.
 */
export type PeriodoRapido = 'hoy' | 'semana' | 'mes';

export const PERIODOS_RAPIDOS: { periodo: PeriodoRapido; texto: string }[] = [
  { periodo: 'hoy', texto: 'Hoy' },
  { periodo: 'semana', texto: 'Semana' },
  { periodo: 'mes', texto: 'Mes' },
];

const DESDE: Record<PeriodoRapido, (hoy: string) => string> = {
  hoy: (hoy) => hoy,
  semana: (hoy) => sumarDias(hoy, -6),
  mes: (hoy) => `${hoy.slice(0, 8)}01`,
};

/** El rango de un atajo: siempre termina hoy. */
export function rangoDelPeriodo(periodo: PeriodoRapido, hoy: string) {
  return { desde: DESDE[periodo](hoy), hasta: hoy };
}

/** El atajo que corresponde a un rango, o null si es personalizado. */
export function periodoDelRango(desde: string, hasta: string, hoy: string): PeriodoRapido | null {
  if (hasta !== hoy) return null;
  const elegido = PERIODOS_RAPIDOS.find(({ periodo }) => DESDE[periodo](hoy) === desde);
  return elegido?.periodo ?? null;
}
