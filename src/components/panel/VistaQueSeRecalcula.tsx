import { Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Lo que muestra números que se recalculan al guardar: mientras llegan los nuevos, se atenúa y
 * dice que se están recalculando, para saber cuándo ya están al día (Santiago, 2026-11-28).
 */
export function VistaQueSeRecalcula({
  recalculando,
  children,
}: {
  recalculando: boolean;
  children: ReactNode;
}) {
  return (
    <div aria-busy={recalculando} className="relative">
      <div className={cn('transition-opacity duration-300', recalculando && 'opacity-40')}>
        {children}
      </div>
      {recalculando ? (
        <p
          role="status"
          className="absolute inset-x-0 top-1/2 mx-auto flex w-fit -translate-y-1/2 items-center gap-2 rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-blue-700 shadow-card ring-1 ring-blue-100"
        >
          <Loader2 size={15} className="animate-spin" aria-hidden="true" />
          Recalculando los números…
        </p>
      ) : null}
    </div>
  );
}
