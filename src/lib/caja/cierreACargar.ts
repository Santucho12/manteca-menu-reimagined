import { esFechaValida } from '../gastos/vencimientos';
import type { DatosDeCierre } from './esquemas';
import type { EstadoDelTurno, Turno } from './turnos';

type Pedido = { fecha?: string; turno?: string };

const turnoValido = (turno?: string): Turno | null =>
  turno === '1' ? 1 : turno === '2' ? 2 : null;

/**
 * Qué cierre abre Cargar cierre: el que pide la dirección si es válido; si no, el que traba el
 * mostrador o el turno abierto de hoy. Un día anterior sin turno pedido es el de la noche.
 */
export function cierreACargar(pedido: Pedido, hoy: string, estado: EstadoDelTurno) {
  const fecha =
    pedido.fecha && esFechaValida(pedido.fecha) && pedido.fecha <= hoy ? pedido.fecha : null;
  const turno = turnoValido(pedido.turno);
  if (fecha) return { fecha, turno: turno ?? (fecha === hoy ? estado.turno : 2) };
  if (estado.motivo === 'ayer' && estado.fechaTrabada && estado.turnoTrabado) {
    return { fecha: estado.fechaTrabada, turno: estado.turnoTrabado };
  }
  return { fecha: hoy, turno: turno ?? estado.turnoTrabado ?? estado.turno };
}

/**
 * Al cambiar la fecha del cierre se vuelve a pedir la pagina: el servidor elige el turno (un
 * dia anterior, la noche) y el fondo sugerido de ese dia. Nada si la fecha no cambia, no
 * existe o es futura.
 */
export function destinoDeLaFecha(nueva: string, actual: string, hoy: string): string | null {
  if (nueva === actual || !esFechaValida(nueva) || nueva > hoy) return null;
  return `/admin/caja?fecha=${nueva}`;
}

// Un medio sin ventas no se escribe a mano: cada uno arranca en 0 (Santiago, 2026-11-23).
export const MEDIOS_EN_CERO = {
  efectivo: '0',
  credito: '0',
  debito: '0',
  qr: '0',
  transferencia: '0',
};

export const QUEDA_EN_CERO = { quedaEnCaja: '0' };

/** Lo facturado de cada tipo de venta controlado: en 0 si no facturó; la cantidad es opcional. */
export const controlesEnCero = (tipos: { canalId: string }[]) =>
  tipos.map(({ canalId }) => ({ canalId, total: '0', cantidad: '' }));

const LO_CONTADO = [
  'efectivo',
  'credito',
  'debito',
  'qr',
  'transferencia',
  'quedaEnCaja',
  'comentario',
] as const;
export type LoContado = Pick<DatosDeCierre, (typeof LO_CONTADO)[number]>;

/** Lo que se contó y no depende del turno: los medios, lo que queda y el comentario. */
export const loContadoDe = (datos: DatosDeCierre) =>
  Object.fromEntries(LO_CONTADO.map((campo) => [campo, datos[campo]])) as LoContado;

/** El cierre de otro turno con lo que ya se había contado; el fondo y lo anotado son del turno. */
export const conservarLoContado = (inicial: DatosDeCierre, contado: LoContado | null) =>
  contado ? { ...inicial, ...contado } : inicial;

/**
 * Lo que se avisa al cerrar la noche de hoy antes de su hora: desde ahí nadie vende hasta mañana.
 * Nulo si ya es la hora o si se carga otro cierre.
 */
export function avisoAntesDeHora(
  cierre: Pick<DatosDeCierre, 'fecha' | 'turno'>,
  estado: EstadoDelTurno,
  ahora: Date,
): string | null {
  if (cierre.fecha !== estado.fecha || cierre.turno !== '2') return null;
  if (estado.turno === 1) return 'Todavía no llegó la hora del cierre de la noche.';
  if (!estado.proximaHora || Date.parse(estado.proximaHora) <= ahora.getTime()) return null;
  return `Todavía no son las ${estado.horaDeCorte.replace(/:00$/, '')}.`;
}
