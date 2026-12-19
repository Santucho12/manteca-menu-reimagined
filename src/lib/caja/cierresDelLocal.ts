import { cantidadDeResultados } from '../panel/lista';

/** Cuántos cierres muestra «Cierres» a la caja: un mes de dos turnos por día. */
export const LIMITE_DE_CIERRES = 60;
/** Hasta dónde se busca: alcanza para juntar los 60 aunque el local haya cerrado varios días. */
export const DIAS_DE_CIERRES = 90;

// Al llegar al tope no se sabe si hay más: no se dice una cantidad que parezca el total.
export const chipDeCierres = (cantidad: number) =>
  cantidad >= LIMITE_DE_CIERRES ? `Últimos ${LIMITE_DE_CIERRES}` : cantidadDeResultados(cantidad);
