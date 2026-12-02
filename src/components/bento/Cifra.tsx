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
 * En la tablet las tarjetas van de a dos: la última de un número impar de tarjetas (la tercera de
 * tres) ocupa toda su fila (Santiago, 2026-12-01, pedido 206). Si sigue a una de fila entera, lo
 * resuelve el Bloque.
 */
const SOLA_EN_SU_FILA = 'md:max-xl:[&:nth-child(odd_of_.cifra):not(:has(~_.cifra))]:col-span-6';

/** En el celular, más compacta: tres tarjetas llenaban casi una pantalla (pedido 206). */
const COMPACTA_EN_EL_CELULAR = 'max-md:px-5 max-md:py-4';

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
    <Bloque
      ancho={ancho}
      className={cn(
        'cifra flex flex-col justify-between self-stretch',
        SOLA_EN_SU_FILA,
        COMPACTA_EN_EL_CELULAR,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-slate-500">{etiqueta}</p>
        {icono ? <IconoDeBloque icono={icono} tono={tono} /> : null}
      </div>
      <div className="mt-4 min-w-0 max-md:mt-1">
        <p
          className={cn(
            'font-display font-bold tracking-tight tabular-nums text-slate-900 break-words',
            grande
              ? 'text-[44px] leading-none max-md:text-[36px]'
              : 'text-[32px] leading-none max-md:text-[28px]',
          )}
        >
          {valor}
        </p>
        {nota ? (
          <p className="mt-2 flex items-start gap-2 text-[13px] leading-snug text-slate-500">
            <span
              aria-hidden="true"
              className={cn('mt-[7px] size-1.5 shrink-0 rounded-full', TONOS[tono].punto)}
            />
            {nota}
          </p>
        ) : null}
      </div>
    </Bloque>
  );
}
