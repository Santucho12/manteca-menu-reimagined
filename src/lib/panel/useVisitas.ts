'use client';

import { useSyncExternalStore } from 'react';
import { urlParaVolver, type Visitas } from './ultimasVisitas';

const CLAVE = 'manteca.ultimasVisitas';

// Es una comodidad de esta pestaña: si el navegador no deja guardar, "Volver" va a la lista sola.
export function leerVisitas(): Visitas {
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE) ?? '{}') as Visitas;
  } catch {
    return {};
  }
}

export function guardarVisitas(visitas: Visitas): void {
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify(visitas));
  } catch {}
}

const sinSuscripcion = () => () => {};

/** La dirección de la lista a la que vuelve un "Volver", con los filtros que tenía. */
export function useUrlParaVolver(href: string): string {
  return useSyncExternalStore(
    sinSuscripcion,
    () => urlParaVolver(leerVisitas(), href),
    () => href,
  );
}
