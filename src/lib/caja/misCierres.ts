import { cantidadDeResultados } from '../panel/lista';

/** Cuántos cierres propios muestra «Mis cierres»: un mes de dos turnos por día. */
export const LIMITE_DE_MIS_CIERRES = 60;

// Al llegar al tope no se sabe si hay más: no se dice una cantidad que parezca el total.
export const chipDeMisCierres = (cantidad: number) =>
  cantidad >= LIMITE_DE_MIS_CIERRES
    ? `Últimos ${LIMITE_DE_MIS_CIERRES}`
    : cantidadDeResultados(cantidad);
