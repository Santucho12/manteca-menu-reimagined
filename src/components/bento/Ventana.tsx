'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { X, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useBloquearElFondo, useCerrarConEscape, useDestinoEnMain } from '@/lib/panel/ventanas';
import { cn } from '@/lib/utils';
import { IconoDeBloque } from './Grilla';
import type { Tono } from './tonos';

type Props = {
  abierta: boolean;
  cerrar: () => void;
  titulo: string;
  nota?: string;
  icono?: LucideIcon;
  tono?: Tono;
  rol?: 'dialog' | 'alertdialog';
  ancha?: boolean;
  children: ReactNode;
};

/** La ventana: sube desde abajo en el celular y aparece al centro en la computadora, sobre un velo claro. */
export function Ventana({
  abierta,
  cerrar,
  titulo,
  nota,
  icono,
  tono,
  rol = 'dialog',
  ancha,
  children,
}: Props) {
  const destino = useDestinoEnMain();
  useCerrarConEscape(abierta, cerrar);
  useBloquearElFondo(abierta);
  const ventana = (
    <AnimatePresence>
      {abierta ? (
        <motion.div
          key="velo"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={cerrar}
          className="fixed inset-0 z-[100] flex items-end justify-center bg-white/55 backdrop-blur-md sm:items-center sm:p-6"
        >
          <motion.div
            role={rol}
            aria-modal="true"
            aria-labelledby="titulo-de-ventana"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 28, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'max-h-[92vh] w-full overflow-y-auto rounded-t-[32px] bg-white p-6 shadow-[0_30px_80px_-20px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/5 sm:rounded-[32px] sm:p-8',
              ancha ? 'sm:max-w-2xl' : 'sm:max-w-md',
            )}
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                {icono ? <IconoDeBloque icono={icono} tono={tono} /> : null}
                <div>
                  <h2
                    id="titulo-de-ventana"
                    className="font-display text-xl font-bold tracking-tight text-slate-900"
                  >
                    {titulo}
                  </h2>
                  {nota ? <p className="text-[13px] text-slate-500">{nota}</p> : null}
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={cerrar}
                className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-900"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
  return destino ? createPortal(ventana, destino) : null;
}
