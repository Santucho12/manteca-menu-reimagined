'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { anotarVisita } from '@/lib/panel/ultimasVisitas';
import { guardarVisitas, leerVisitas } from '@/lib/panel/useVisitas';

/** Anota cada pantalla con sus filtros, para que "Volver" deje la lista como estaba. */
export function RegistroDeVisitas() {
  const ruta = usePathname();
  const busqueda = useSearchParams().toString();
  useEffect(() => {
    guardarVisitas(anotarVisita(leerVisitas(), ruta, busqueda ? `?${busqueda}` : ''));
  }, [ruta, busqueda]);
  return null;
}
