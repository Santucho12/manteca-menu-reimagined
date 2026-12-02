import { nombreDelTurno } from '../caja/turnos';
import { parteDelTotal, ticketPromedio } from './ventas';

/** Lo que devuelve reporte_ventas_por_momento. */
export type MomentoLeido = {
  dia_semana: number;
  hora: number | null;
  turno: number;
  ventas: number;
  monto_centavos: number;
};

const NOMBRES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

/** De 1 (lunes) a 7 (domingo). */
export function diaDeLaSemana(dia: string): number {
  const domingoEsCero = new Date(`${dia}T00:00:00Z`).getUTCDay();
  return domingoEsCero === 0 ? 7 : domingoEsCero;
}

/** En cuántos días de cada día de la semana hubo ventas (los días, sin repetir). */
export function vecesDeCadaDia(diasConVentas: string[]): number[] {
  const veces = [0, 0, 0, 0, 0, 0, 0];
  for (const dia of new Set(diasConVentas)) veces[diaDeLaSemana(dia) - 1]! += 1;
  return veces;
}

const sumarDonde = (filas: MomentoLeido[], donde: (f: MomentoLeido) => boolean) =>
  filas.filter(donde).reduce(
    (s, f) => ({
      ventas: s.ventas + f.ventas,
      montoCentavos: s.montoCentavos + f.monto_centavos,
    }),
    { ventas: 0, montoCentavos: 0 },
  );

/**
 * Cada día de la semana con su total y su promedio por día que vendió: un mes puede tener cinco
 * sábados y cuatro martes, y el total solo engaña. Se divide por los días con ventas, no por todos
 * los del período: los que el local no abrió, o los de antes de que se cargara nada, lo hundían
 * (con Año y cinco días vendidos, salía casi cincuenta veces más chico).
 */
export function porDiaDeLaSemana(filas: MomentoLeido[], diasConVentas: string[]) {
  const veces = vecesDeCadaDia(diasConVentas);
  return NOMBRES.map((nombre, i) => {
    const suma = sumarDonde(filas, (f) => f.dia_semana === i + 1);
    const n = veces[i]!;
    const promedioCentavos = n === 0 ? null : Math.round(suma.montoCentavos / n);
    return { dia: i + 1, nombre, ...suma, veces: n, promedioCentavos };
  });
}

const textoDeHora = (hora: number) => `${String(hora).padStart(2, '0')} h`;

/** Una fila por hora con ventas, en orden. */
export function porHora(filas: MomentoLeido[]) {
  const horas = [...new Set(filas.flatMap((f) => (f.hora === null ? [] : [f.hora])))];
  return horas
    .sort((a, b) => a - b)
    .map((hora) => ({
      hora,
      texto: textoDeHora(hora),
      ...sumarDonde(filas, (f) => f.hora === hora),
    }));
}

/** Lo que se cargó con otra fecha que la del cobro: no tiene hora. */
export const sinHora = (filas: MomentoLeido[]) => sumarDonde(filas, (f) => f.hora === null);

/** La nota del gráfico por hora: cuántas ventas no tienen hora y por qué. */
export function notaDeLaHora({ ventas }: { ventas: number }): string {
  if (ventas === 0) return 'A qué hora se cobró cada venta.';
  if (ventas === 1)
    return '1 venta cargada otro día que el de su cobro no tiene hora y no está acá.';
  return `${ventas} ventas cargadas otro día que el de su cobro no tienen hora y no están acá.`;
}

type Hora = ReturnType<typeof porHora>[number];

// Más ventas gana; con las mismas, más plata; y si empatan, queda la más temprana (vienen en orden).
const masMovida = (a: Hora, b: Hora) =>
  b.ventas > a.ventas || (b.ventas === a.ventas && b.montoCentavos > a.montoCentavos) ? b : a;

/** La hora en que más se vende, sumando todos los días: «10 a 11 h». Sin hora, nada. */
export function horaPico(filas: MomentoLeido[]): string | null {
  const horas = porHora(filas);
  if (horas.length === 0) return null;
  const { hora } = horas.reduce(masMovida);
  const dosCifras = (h: number) => String(h).padStart(2, '0');
  return `${dosCifras(hora)} a ${dosCifras((hora + 1) % 24)} h`;
}

// Los colores de los turnos en todo el sistema (Santiago, 2026-11-21): el Mediodía en amarillo,
// como el sol, y la Noche en violeta.
export const COLOR_DEL_MEDIODIA = '#eab308';
export const COLOR_DE_LA_NOCHE = '#8b5cf6';

/** El Mediodía y la Noche, con su ticket, lo que representa, su hora pico y su color. */
export function porTurnoDeVentas(filas: MomentoLeido[]) {
  const total = sumarDonde(filas, () => true).montoCentavos;
  return ([1, 2] as const).map((turno) => {
    const suma = sumarDonde(filas, (f) => f.turno === turno);
    return {
      turno,
      nombre: nombreDelTurno(turno),
      ...suma,
      ticketCentavos: ticketPromedio(suma.montoCentavos, suma.ventas),
      parte: parteDelTotal(suma.montoCentavos, total),
      horaPico: horaPico(filas.filter((f) => f.turno === turno)),
      color: turno === 1 ? COLOR_DEL_MEDIODIA : COLOR_DE_LA_NOCHE,
    };
  });
}
