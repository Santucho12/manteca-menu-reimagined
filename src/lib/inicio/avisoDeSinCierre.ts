import { textoDeAyerSinCierre } from '../caja/turnos';
import type { Aviso } from './avisos';

export type TurnoSinCierre = { fecha: string; turno: 1 | 2 };
/** Los turnos con ventas y sin cierre, del más viejo al más nuevo; ayer entra aunque no falte. */
export type SinCierre = { ayer: string; turnos: TurnoSinCierre[] };

const MOSTRADOS = 2;

// '2026-12-12' -> '12/12'
const diaYMes = (dia: string) => dia.slice(5).split('-').reverse().join('/');
const nombreDelTurno = ({ turno }: TurnoSinCierre) => (turno === 1 ? 'mediodía' : 'noche');

const aviso = (texto: string, turnos: TurnoSinCierre[], resto: Partial<Aviso> = {}): Aviso => ({
  texto,
  enlace: `/admin/caja/control?desde=${turnos[0]!.fecha}&hasta=${turnos.at(-1)!.fecha}`,
  seccion: 'caja',
  cantidad: turnos.length,
  ...resto,
});

function cuales(turnos: TurnoSinCierre[]): string {
  const vistos = turnos
    .slice(0, MOSTRADOS)
    .map((t) => `${diaYMes(t.fecha)} (${nombreDelTurno(t)})`);
  const mas = turnos.length - vistos.length;
  return `${vistos.join(' · ')}${mas > 0 ? ` y ${mas} más` : ''}.`;
}

/** Un turno sin cierre se avisa hasta que se carga, aunque sea de hace días (pedido 243). */
export function avisoDeSinCierre(sinCierre: SinCierre | null): Aviso[] {
  const turnos = sinCierre?.turnos ?? [];
  const [primero] = turnos;
  if (!sinCierre || !primero) return [];
  if (turnos.every((t) => t.fecha === sinCierre.ayer)) {
    return [aviso(textoDeAyerSinCierre(turnos.map((t) => t.turno))!, turnos)];
  }
  const accion = 'Cargar cierre';
  if (turnos.length === 1) {
    const cual = primero.turno === 1 ? 'del mediodía' : 'de la noche';
    const texto = `Quedó sin cargar el cierre ${cual} del ${diaYMes(primero.fecha)}.`;
    return [aviso(texto, turnos, { accion })];
  }
  return [
    aviso(`Hay ${turnos.length} turnos sin cierre.`, turnos, { detalle: cuales(turnos), accion }),
  ];
}
