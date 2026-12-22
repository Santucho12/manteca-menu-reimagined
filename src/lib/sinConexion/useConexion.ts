'use client';

import { useSyncExternalStore } from 'react';

// Si la pantalla se abrió sin internet y desde cuándo se cortó con la pantalla abierta (pedido 247).
let abiertaSinConexion: boolean | null = null;
let cortadaEn: string | null = null;

function suscribir(avisar: () => void): () => void {
  const cambio = () => {
    cortadaEn = navigator.onLine ? null : new Date().toISOString();
    if (navigator.onLine) abiertaSinConexion = false;
    avisar();
  };
  window.addEventListener('online', cambio);
  window.addEventListener('offline', cambio);
  return () => {
    window.removeEventListener('online', cambio);
    window.removeEventListener('offline', cambio);
  };
}

// Un texto y no un objeto: React compara la foto con la anterior y un objeto nuevo sería otro.
function foto(): string {
  abiertaSinConexion ??= !navigator.onLine;
  if (navigator.onLine) return '';
  return abiertaSinConexion ? 'abierta' : (cortadaEn ?? new Date().toISOString());
}

export type Conexion =
  { enLinea: true } | { enLinea: false; abiertaSinConexion: boolean; cortadaEn: string | null };

/** El estado de la conexión del equipo; en el servidor, siempre con internet. */
export function useConexion(): Conexion {
  const valor = useSyncExternalStore(suscribir, foto, () => '');
  if (valor === '') return { enLinea: true };
  if (valor === 'abierta') return { enLinea: false, abiertaSinConexion: true, cortadaEn: null };
  return { enLinea: false, abiertaSinConexion: false, cortadaEn: valor };
}
