'use client';

import { motion } from 'framer-motion';
import { Clock } from 'lucide-react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { enlaceDelCierre, textoDeLaTraba, type EstadoDelTurno } from '@/lib/caja/turnos';
import { useBloquearElFondo, useDestinoEnMain } from '@/lib/panel/ventanas';

const PILDORA =
  'inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-semibold transition-all active:scale-[0.97] disabled:opacity-45';

type Props = {
  estado: EstadoDelTurno;
  postergar: () => void;
  postergando: boolean;
  error?: string;
  /** Dónde ve los cierres quien mira. */
  cierres: string;
};

/**
 * La traba del cierre: no se cierra con Escape ni tocando afuera. Se sale cargando el cierre o
 * postergándolo; después del cierre de la noche, yendo a ver los cierres.
 */
export function VentanaDelCierre({ estado, postergar, postergando, error, cierres }: Props) {
  const destino = useDestinoEnMain();
  useBloquearElFondo(true);
  const ventana = (
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-900/60 backdrop-blur-xs sm:items-center sm:p-4">
      <motion.div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="titulo-del-cierre"
        aria-describedby="texto-del-cierre"
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-md space-y-5 rounded-t-[28px] bg-white p-6 shadow-[0_30px_80px_-30px_rgba(15,23,42,0.6)] sm:rounded-[28px] md:p-7"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-orange-50 text-orange-700">
            <Clock size={20} aria-hidden />
          </span>
          <h2
            id="titulo-del-cierre"
            className="font-display text-xl font-bold tracking-tight text-slate-900"
          >
            Cierre de caja
          </h2>
        </div>
        <p id="texto-del-cierre" className="text-sm leading-relaxed text-slate-600">
          {textoDeLaTraba(estado)}
        </p>
        {error ? (
          <p
            role="alert"
            className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"
          >
            {error}
          </p>
        ) : null}
        {estado.motivo === 'cerrada' ? (
          <Link
            href={cierres}
            className={cn(PILDORA, 'w-full bg-slate-900 text-white hover:bg-slate-800')}
            autoFocus
          >
            Ver los cierres
          </Link>
        ) : (
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              className={cn(
                PILDORA,
                'bg-white text-slate-800 ring-1 ring-slate-200 hover:ring-slate-300',
              )}
              onClick={postergar}
              disabled={postergando}
            >
              {postergando ? 'Postergando...' : 'Postergar 10 min'}
            </button>
            <Link
              href={enlaceDelCierre(estado)}
              className={cn(PILDORA, 'bg-slate-900 text-white hover:bg-slate-800')}
              autoFocus
            >
              Hacer el cierre
            </Link>
          </div>
        )}
      </motion.div>
    </div>
  );
  return destino ? createPortal(ventana, destino) : null;
}
