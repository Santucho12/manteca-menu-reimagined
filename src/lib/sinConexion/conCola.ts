import { exito, type Resultado } from '../resultado';
import type { Persona } from '../vender/cola';
import { EN_COLA, encolarAccion, type EnCola, type NombreDeAccion } from './colaDeAcciones';

const QUIEN = 'manteca:quien';
export const EVENTO_DE_ACCIONES = 'manteca:acciones-sin-mandar';

/** El marco anota quién entró en este equipo: lo guardado sin internet queda a su nombre. */
export const anotarQuien = (quien: Persona) => localStorage.setItem(QUIEN, JSON.stringify(quien));

function quienEnElEquipo(): Persona | null {
  try {
    return JSON.parse(localStorage.getItem(QUIEN) ?? 'null') as Persona | null;
  } catch {
    return null;
  }
}

function guardarEnElEquipo(nombre: NombreDeAccion, datos: unknown): Resultado<EnCola> | null {
  const por = quienEnElEquipo();
  if (!por) return null;
  encolarAccion(localStorage, { nombre, datos, por, guardadaEn: new Date().toISOString() });
  window.dispatchEvent(new Event(EVENTO_DE_ACCIONES));
  return exito(EN_COLA);
}

/**
 * Sin internet, en vez de fallar, la acción queda guardada en el equipo y se manda sola al volver
 * (pedido 248). Solo si seguro no salió: con internet, un corte a mitad de camino se avisa como
 * siempre, porque pudo haber llegado.
 */
export function conCola<T, R>(nombre: NombreDeAccion, accion: (datos: T) => Promise<Resultado<R>>) {
  return async (datos: T): Promise<Resultado<R | EnCola>> => {
    const sinInternet = () => (navigator.onLine ? null : guardarEnElEquipo(nombre, datos));
    const guardada = sinInternet();
    if (guardada) return guardada;
    try {
      return await accion(datos);
    } catch (error) {
      const tarde = sinInternet();
      if (tarde) return tarde;
      throw error;
    }
  };
}
