import type { AccionEnCola, NombreDeAccion } from './colaDeAcciones';

const TITULOS: Record<NombreDeAccion, string> = {
  cargarGasto: 'Gasto nuevo',
  pagar: 'Pago de un gasto',
  cargarCompras: 'Compra',
  anotarMovimiento: 'Movimiento de la caja',
  guardarCierre: 'Cierre de caja',
  anularVenta: 'Anulación de una venta',
  editarVenta: 'Corrección de una venta',
};

export const tituloDeAccion = (nombre: NombreDeAccion) => TITULOS[nombre];

export const AVISO_EN_COLA =
  'Sin internet: quedó guardado en este equipo y se manda solo cuando vuelva la conexión.';

const cosas = (n: number) => (n === 1 ? '1 cosa guardada' : `${n} cosas guardadas`);

/** Arriba de la lista: cuántas esperan internet y cuántas la base no aceptó (pedido 248). */
export function tituloDeLaCola(cola: AccionEnCola[]): string {
  const rechazadas = cola.filter((a) => a.rechazo).length;
  const total = `${cosas(cola.length)} en este equipo`;
  if (!rechazadas) return `${total} ${cola.length === 1 ? 'espera' : 'esperan'} internet`;
  if (rechazadas === cola.length && cola.length === 1) return `${total} no se pudo guardar`;
  return `${total}: ${rechazadas} no se ${rechazadas === 1 ? 'pudo' : 'pudieron'} guardar`;
}
