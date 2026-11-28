import { sumarDias } from '../reportes/periodos';

/**
 * Los atajos de los filtros de fecha (Santiago, 2026-11-21): hoy, la semana (los últimos 7 días,
 * como el Control de cierres) y el mes (del 1 a hoy, como Reportes). Lo demás es personalizado.
 */
export type PeriodoRapido = 'hoy' | 'semana' | 'mes' | 'trimestre' | 'anio';
export type OpcionDePeriodo = { periodo: PeriodoRapido; texto: string };

export const PERIODOS_RAPIDOS: OpcionDePeriodo[] = [
  { periodo: 'hoy', texto: 'Hoy' },
  { periodo: 'semana', texto: 'Semana' },
  { periodo: 'mes', texto: 'Mes' },
];

/** Reportes mira más lejos: suma 3 meses y año (pedido 127). */
export const PERIODOS_DE_REPORTES: OpcionDePeriodo[] = [
  ...PERIODOS_RAPIDOS,
  { periodo: 'trimestre', texto: '3 meses' },
  { periodo: 'anio', texto: 'Año' },
];

/** El día 1 del mes que está esa cantidad de meses atrás. */
function primeroDeHace(hoy: string, meses: number): string {
  const [anio, mes] = hoy.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(anio, mes - 1 - meses, 1)).toISOString().slice(0, 10);
}

const DESDE: Record<PeriodoRapido, (hoy: string) => string> = {
  hoy: (hoy) => hoy,
  semana: (hoy) => sumarDias(hoy, -6),
  mes: (hoy) => `${hoy.slice(0, 8)}01`,
  trimestre: (hoy) => primeroDeHace(hoy, 2),
  anio: (hoy) => `${hoy.slice(0, 4)}-01-01`,
};

/** El rango de un atajo: siempre termina hoy. */
export function rangoDelPeriodo(periodo: PeriodoRapido, hoy: string) {
  return { desde: DESDE[periodo](hoy), hasta: hoy };
}

/** El atajo que corresponde a un rango, o null si es personalizado. */
export function periodoDelRango(
  desde: string,
  hasta: string,
  hoy: string,
  opciones: OpcionDePeriodo[] = PERIODOS_RAPIDOS,
): PeriodoRapido | null {
  if (hasta !== hoy) return null;
  const elegido = opciones.find(({ periodo }) => DESDE[periodo](hoy) === desde);
  return elegido?.periodo ?? null;
}
