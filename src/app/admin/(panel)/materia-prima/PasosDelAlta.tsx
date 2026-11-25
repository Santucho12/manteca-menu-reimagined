import { Check } from 'lucide-react';
import { Fragment } from 'react';
import { pasosDelAlta, type EstadoDelPaso } from '@/lib/materia-prima/alta';
import { cn } from '@/lib/utils';

const CIRCULO: Record<EstadoDelPaso, string> = {
  hecho: 'bg-emerald-500 text-white',
  actual: 'bg-slate-900 text-white',
  falta: 'bg-slate-100 text-slate-400',
};

const TEXTO: Record<EstadoDelPaso, string> = {
  hecho: 'text-emerald-700',
  actual: 'text-slate-900',
  falta: 'text-slate-400',
};

/** Cargar un insumo va en dos pasos: arriba se ve cuál se hizo y en cuál se está. */
export function PasosDelAlta({ actual }: { actual: 1 | 2 }) {
  const pasos = pasosDelAlta(actual);
  return (
    <ol
      aria-label="Pasos para cargar el insumo"
      className="flex items-center gap-2 rounded-[28px] bg-white px-4 py-4 md:gap-3 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_18px_40px_-18px_rgba(16,24,40,0.18)] ring-1 ring-slate-900/[0.04] md:px-7"
    >
      {pasos.map((paso, i) => (
        <Fragment key={paso.numero}>
          {i > 0 ? (
            <li
              aria-hidden="true"
              className={cn(
                'h-0.5 min-w-3 flex-1 rounded-full',
                paso.estado === 'falta' ? 'bg-slate-200' : 'bg-emerald-400',
              )}
            />
          ) : null}
          <li
            aria-current={paso.estado === 'actual' ? 'step' : undefined}
            className="flex shrink-0 items-center gap-2"
          >
            <span
              className={cn(
                'grid size-8 place-items-center rounded-full font-display text-sm font-bold',
                CIRCULO[paso.estado],
              )}
            >
              {paso.estado === 'hecho' ? (
                <Check size={16} strokeWidth={3} aria-hidden="true" />
              ) : (
                paso.numero
              )}
            </span>
            <span className={cn('text-sm font-semibold', TEXTO[paso.estado])}>
              <span className="sr-only">Paso {paso.numero}: </span>
              {paso.titulo}
              {paso.estado === 'hecho' ? <span className="sr-only"> (hecho)</span> : null}
            </span>
          </li>
        </Fragment>
      ))}
    </ol>
  );
}
