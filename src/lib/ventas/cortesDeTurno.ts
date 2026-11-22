import { nombreDelTurno, type Turno } from '../caja/turnos';
import { fechaParaMostrar } from '../gastos/pantalla';

type Cortable = { fecha: string; turno?: number; cierre_id?: string | null };
export type CorteDeTurno = { texto: string; cargado: boolean; enlace: string | null };

const cambiaDeTurno = (antes: Cortable | undefined, ahora: Cortable) =>
  !antes || antes.fecha !== ahora.fecha || antes.turno !== ahora.turno;

/**
 * La franja que va antes del primer renglón de cada turno: a qué cierre entran las ventas de abajo,
 * o que todavía no tienen. El turno de una venta lo fija la base según el cierre del Mediodía.
 */
export function corteDeTurno(antes: Cortable | undefined, ahora: Cortable): CorteDeTurno | null {
  if (!ahora.turno || !cambiaDeTurno(antes, ahora)) return null;
  const turno = nombreDelTurno(ahora.turno as Turno);
  const dia = fechaParaMostrar(ahora.fecha).slice(0, 5);
  if (!ahora.cierre_id) {
    return { texto: `${turno} · ${dia} · sin cerrar todavía`, cargado: false, enlace: null };
  }
  return {
    texto: `Cierre del ${turno} · ${dia}`,
    cargado: true,
    enlace: `/admin/caja/cierres/${ahora.cierre_id}`,
  };
}
