'use client';

import { useEffect, useState } from 'react';
import type { Aviso } from '@/lib/inicio/avisos';
import { VentanaDeAvisos } from './VentanaDeAvisos';

/** "Ver todos": la lista entera en una ventana agrupada por sección (Santiago, 2026-11-21). */
type Props = {
  avisos: Aviso[];
  ocultos: number;
  descartar: (aviso: Aviso) => void;
  descartarTodos: (avisos: Aviso[]) => void;
};

export function VerTodosLosAvisos({ avisos, ocultos, descartar, descartarTodos }: Props) {
  const [abierta, setAbierta] = useState(false);
  useEffect(() => {
    if (!abierta) return;
    const cerrar = (e: KeyboardEvent) => e.key === 'Escape' && setAbierta(false);
    window.addEventListener('keydown', cerrar);
    return () => window.removeEventListener('keydown', cerrar);
  }, [abierta]);
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierta(true)}
        className="mx-5 mb-4 h-9 rounded-lg border border-border text-xs font-bold text-slate-600 transition-colors hover:bg-slate-50"
      >
        Ver todos ({ocultos} más)
      </button>
      {abierta ? (
        <VentanaDeAvisos
          avisos={avisos}
          descartar={descartar}
          descartarTodos={descartarTodos}
          cerrar={() => setAbierta(false)}
        />
      ) : null}
    </>
  );
}
