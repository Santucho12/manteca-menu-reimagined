import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Bloque, IconoDeBloque, type Ancho } from './Grilla';
import { TONOS, type Tono } from './tonos';

type Props = {
  etiqueta: string;
  valor: string;
  nota?: string;
  icono?: LucideIcon;
  tono?: Tono;
  ancho?: Ancho;
  /** El bloque grande: el número más grande. */
  grande?: boolean;
};

/**
 * Un número protagonista en su bloque: la etiqueta, el monto grande y una nota. Sin gráfico
 * chico: Santiago no lo quiere (2026-11-21).
 */
export function Cifra({
  etiqueta,
  valor,
  nota,
  icono,
  tono = 'apagado',
  ancho = 'cuarto',
  grande,
}: Props) {
  return (
    <Bloque ancho={ancho} className="flex flex-col justify-between self-stretch">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-slate-500">{etiqueta}</p>
        {icono ? <IconoDeBloque icono={icono} tono={tono} /> : null}
      </div>
      <div className="mt-4 min-w-0">
        <p
          className={cn(
            'font-display font-bold tracking-tight tabular-nums text-slate-900 break-words',
            grande ? 'text-[44px] leading-none' : 'text-[32px] leading-none',
          )}
        >
          {valor}
        </p>
        {nota ? (
          <p className="mt-2 flex items-center gap-1.5 text-[13px] text-slate-500">
            <span aria-hidden="true" className={cn('size-1.5 rounded-full', TONOS[tono].punto)} />
            {nota}
          </p>
        ) : null}
      </div>
    </Bloque>
  );
}
