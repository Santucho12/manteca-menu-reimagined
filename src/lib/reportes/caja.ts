import { fechaParaMostrar } from '../gastos/pantalla';
import { diasQueNoAbrio } from '../caja/dias';
import { nombreDelTurno, type Turno } from '../caja/turnos';
import type { Periodo } from './periodos';

export type CierreDelReporte = {
  fecha: string;
  turno: Turno;
  persona: string;
  declaradoCentavos: number;
  diferenciaCentavos: number | null;
};
export type FilaDeCaja = {
  fecha: string;
  turno: Turno | null;
  cierre: CierreDelReporte | null;
  noAbrio: boolean;
};
export type ResumenDeEmpleado = {
  persona: string;
  cierres: number;
  faltanteCentavos: number;
  sobranteCentavos: number;
};

const orden = (fila: FilaDeCaja) => `${fila.fecha}|${fila.turno ?? 3}`;

const noAbrio = (fecha: string): FilaDeCaja => ({
  fecha,
  turno: null,
  cierre: null,
  noAbrio: true,
});

/** Los cierres, los turnos pendientes y los dias que el local no abrio, del mas nuevo al mas viejo. */
export function filasDeCaja(
  cierres: CierreDelReporte[],
  pendientes: { fecha: string; turno: Turno }[],
  sinAbrir: string[] = [],
): FilaDeCaja[] {
  const conCierre = cierres.map((c) => c.fecha);
  return [
    ...cierres.map((cierre) => ({
      fecha: cierre.fecha,
      turno: cierre.turno,
      cierre,
      noAbrio: false,
    })),
    ...pendientes.map(({ fecha, turno }) => ({ fecha, turno, cierre: null, noAbrio: false })),
    ...diasQueNoAbrio({ conCierre, sinAbrir }).map(noAbrio),
  ].sort((a, b) => orden(b).localeCompare(orden(a)));
}

function sumarCierre(previo: ResumenDeEmpleado, diferencia: number | null): ResumenDeEmpleado {
  const d = diferencia ?? 0;
  return {
    ...previo,
    cierres: previo.cierres + 1,
    faltanteCentavos: previo.faltanteCentavos + Math.max(0, -d),
    sobranteCentavos: previo.sobranteCentavos + Math.max(0, d),
  };
}

/**
 * Cuántos cierres cargó cada persona, con lo que faltó y lo que sobró por separado: sumados, un
 * faltante grande se tapaba con un sobrante (pedido 123).
 */
export function resumenPorEmpleado(cierres: CierreDelReporte[]): ResumenDeEmpleado[] {
  const personas = new Map<string, ResumenDeEmpleado>();
  for (const c of cierres) {
    const vacio = { persona: c.persona, cierres: 0, faltanteCentavos: 0, sobranteCentavos: 0 };
    personas.set(c.persona, sumarCierre(personas.get(c.persona) ?? vacio, c.diferenciaCentavos));
  }
  return [...personas.values()].sort((a, b) => a.persona.localeCompare(b.persona));
}

/** Cuántas barras lleva el gráfico de Caja como mucho: un mes con dos turnos por día. */
export const MAXIMO_DE_DIFERENCIAS = 31;

// Con un período de más de un año, «27/11» no dice de cuál: va con el año corto.
const fechaCorta = (fecha: string, conAnio: boolean) =>
  conAnio
    ? `${fechaParaMostrar(fecha).slice(0, 6)}${fecha.slice(2, 4)}`
    : fechaParaMostrar(fecha).slice(0, 5);

const conDiferencia = (c: CierreDelReporte) =>
  c.diferenciaCentavos !== null && c.diferenciaCentavos !== 0;

/**
 * Solo los cierres con diferencia, las más grandes si son muchas, del más viejo al más nuevo y con
 * su turno: con todos los cierres, un año hacía un gráfico de miles de píxeles (pedido 123).
 */
export function diferenciasDelGrafico(cierres: CierreDelReporte[], periodo?: Periodo) {
  const conAnio = !!periodo && periodo.desde.slice(0, 4) !== periodo.hasta.slice(0, 4);
  return cierres
    .filter(conDiferencia)
    .sort((a, b) => Math.abs(b.diferenciaCentavos!) - Math.abs(a.diferenciaCentavos!))
    .slice(0, MAXIMO_DE_DIFERENCIAS)
    .sort((a, b) => `${a.fecha}${a.turno}`.localeCompare(`${b.fecha}${b.turno}`))
    .map((c) => ({
      nombre: `${fechaCorta(c.fecha, conAnio)} ${nombreDelTurno(c.turno)}`,
      montoCentavos: c.diferenciaCentavos!,
    }));
}
