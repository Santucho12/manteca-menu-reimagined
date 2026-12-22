import type { Resultado } from '../resultado';
import { MENSAJES } from '../usuarios/errores';
import type { Almacen, Persona } from '../vender/cola';

export type { Almacen, Persona };

/** Lo que se puede cargar sin internet (pedido 248). Cada nombre tiene su acción en el panel. */
export type NombreDeAccion =
  | 'cargarGasto'
  | 'pagar'
  | 'cargarCompras'
  | 'anotarMovimiento'
  | 'guardarCierre'
  | 'anularVenta'
  | 'editarVenta';

export type AccionEnCola = {
  id: string;
  nombre: NombreDeAccion;
  datos: unknown;
  por: Persona;
  guardadaEn: string;
  /** Por qué la base no la aceptó: no se vuelve a mandar sola. */
  rechazo?: string;
};

/** Lo que contesta una acción que quedó guardada en el equipo en vez de mandarse. */
export const EN_COLA = { enCola: true } as const;
export type EnCola = typeof EN_COLA;

export const esEnCola = (datos: unknown): datos is EnCola =>
  typeof datos === 'object' && datos !== null && (datos as { enCola?: unknown }).enCola === true;

const CLAVE = 'acciones-sin-mandar';

export function leerAcciones(almacen: Almacen): AccionEnCola[] {
  try {
    const leido: unknown = JSON.parse(almacen.getItem(CLAVE) ?? '[]');
    return Array.isArray(leido) ? (leido as AccionEnCola[]) : [];
  } catch {
    return [];
  }
}

const guardar = (almacen: Almacen, cola: AccionEnCola[]) =>
  almacen.setItem(CLAVE, JSON.stringify(cola));

/** La deja al final de la cola: se mandan en el orden en que se cargaron. */
export function encolarAccion(almacen: Almacen, accion: Omit<AccionEnCola, 'id'>): AccionEnCola {
  const nueva = { ...accion, id: crypto.randomUUID() };
  guardar(almacen, [...leerAcciones(almacen), nueva]);
  return nueva;
}

export const sacarAccion = (almacen: Almacen, id: string) =>
  guardar(
    almacen,
    leerAcciones(almacen).filter((a) => a.id !== id),
  );

/** Quien la ve rechazada decide no cargarla: sale de la cola sin mandarse. */
export const descartar = sacarAccion;

export const marcarRechazoDeAccion = (almacen: Almacen, id: string, rechazo: string) =>
  guardar(
    almacen,
    leerAcciones(almacen).map((a) => (a.id === id ? { ...a, rechazo } : a)),
  );

/** Las que se mandan solas: ni rechazadas ni de otra persona. */
export const paraMandarAcciones = (cola: AccionEnCola[], quienId: string) =>
  cola.filter((a) => !a.rechazo && a.por.id === quienId);

// Se arreglan solos al volver a ingresar: la acción espera en vez de quedar rechazada.
const SE_ARREGLAN_SOLOS: ReadonlySet<string> = new Set([
  MENSAJES.sesionVencida,
  MENSAJES.desactivada,
]);

/** Qué hacer con una acción de la cola según lo que contestó la base; null, si no contestó. */
export function trasMandarAccion(
  resultado: Resultado<unknown> | null,
): 'sacar' | 'esperar' | 'marcar' {
  if (!resultado) return 'esperar';
  if (resultado.ok) return 'sacar';
  return SE_ARREGLAN_SOLOS.has(resultado.mensaje) ? 'esperar' : 'marcar';
}
