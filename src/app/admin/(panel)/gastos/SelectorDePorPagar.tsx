'use client';

import { useState, type ReactNode } from 'react';
import { FLOTA } from '@/components/bento/tonos';
import { cn } from '@/lib/utils';

export type VistaDelSelector = {
  valor: string;
  texto: string;
  cantidad: number;
  contenido: ReactNode;
};

type Props = { vistas: VistaDelSelector[]; inicial: string };

/**
 * Los botones de Próximos pagos (pedido 171): cada uno muestra su tabla, que llega armada del
 * servidor, así cambiar de vista es al instante. Viene elegida la del pago que pidió un enlace.
 */
export function SelectorDePorPagar({ vistas, inicial }: Props) {
  const [elegida, setElegida] = useState(inicial);
  const actual = vistas.find((v) => v.valor === elegida) ?? vistas[0];
  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Qué ver"
        className={cn('mx-6 grid grid-cols-3 gap-1.5 rounded-[28px] bg-white p-1.5 md:mx-7', FLOTA)}
      >
        {vistas.map((v) => {
          const activa = v.valor === actual?.valor;
          return (
            <button
              key={v.valor}
              type="button"
              role="tab"
              aria-selected={activa}
              onClick={() => setElegida(v.valor)}
              className={cn(
                'flex h-11 items-center justify-center gap-1 whitespace-nowrap rounded-[22px] px-1.5 text-xs font-semibold transition-colors sm:gap-2 sm:px-2 sm:text-sm',
                activa
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900',
              )}
            >
              {v.texto}
              <span
                className={cn(
                  'rounded-full px-1.5 text-xs tabular-nums',
                  activa ? 'bg-white/15' : 'bg-slate-100',
                )}
              >
                {v.cantidad}
              </span>
            </button>
          );
        })}
      </div>
      <div role="tabpanel" aria-label={actual?.texto}>
        {actual?.contenido}
      </div>
    </div>
  );
}
