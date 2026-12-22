'use client';

import { useEffect } from 'react';
import { ALMACEN } from '@/lib/sinConexion/almacen';

/** Al llegar al ingreso (por Salir o por una cuenta desactivada), el equipo olvida el panel guardado. */
export function OlvidarLoGuardado() {
  useEffect(() => {
    globalThis.caches?.delete(ALMACEN).catch(() => undefined);
  }, []);
  return null;
}
