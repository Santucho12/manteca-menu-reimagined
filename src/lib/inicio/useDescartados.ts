'use client';

import { useSyncExternalStore } from 'react';
import { diaEnArgentina } from '../fechas';
import type { Aviso } from './avisos';
import { conUnDescartado, sinDescartados, type Descartados } from './avisosALaVista';

// v2: los eliminados guardan cuánto restan del menú lateral.
const CLAVE = 'manteca.avisosDescartados.v2';

const EVENTO = 'manteca:avisos-descartados';

// Es una comodidad de este equipo: si el navegador no deja guardar, el aviso vuelve al recargar.
function leerTexto(): string {
  try {
    return localStorage.getItem(CLAVE) ?? 'null';
  } catch {
    return 'null';
  }
}

function suscribir(avisar: () => void) {
  window.addEventListener(EVENTO, avisar);
  return () => window.removeEventListener(EVENTO, avisar);
}

/** Lo eliminado hoy en este equipo; lo comparten Inicio y el menú lateral. */
export function useDescartadosDeHoy() {
  const texto = useSyncExternalStore(suscribir, leerTexto, () => 'null');
  return { descartados: JSON.parse(texto) as Descartados | null, hoy: diaEnArgentina(new Date()) };
}

/** Los avisos que quedan a la vista y cómo eliminarlos: uno con el tacho o todos juntos. */
export function useDescartados(avisos: Aviso[]) {
  const { descartados, hoy } = useDescartadosDeHoy();
  const guardar = (nuevo: Descartados) => {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(nuevo));
    } catch {}
    window.dispatchEvent(new Event(EVENTO));
  };
  const descartar = (aviso: Aviso) => guardar(conUnDescartado(descartados, aviso, hoy));
  const descartarTodos = (lista: Aviso[]) => {
    const todos = lista.reduce<Descartados | null>(
      (previos, a) => conUnDescartado(previos, a, hoy),
      descartados,
    );
    if (todos) guardar(todos);
  };
  return { quedan: sinDescartados(avisos, descartados, hoy), descartar, descartarTodos };
}
