'use client';

import { ChevronDown, ShoppingBag } from 'lucide-react';
import { bajarSuaveHasta } from '@/lib/panel/scrollSuave';
import { formatearPesos } from '@/lib/plata';

type Props = { renglones: number; totalCentavos: number; destino: string };

/**
 * En el celular y la tablet la cuenta va debajo de todos los productos: esta barra, fija arriba de
 * la de abajo, muestra el total y baja hasta Cobrar (pedido 206).
 */
export function BarraDeLaCuenta({ renglones, totalCentavos, destino }: Props) {
  if (renglones === 0) return null;
  return (
    <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 px-4 pb-3 lg:hidden">
      <button
        type="button"
        onClick={() => bajarSuaveHasta(destino)}
        className="mx-auto flex w-full max-w-xl items-center gap-3 rounded-2xl bg-slate-900 px-5 py-3 text-left text-white shadow-[0_18px_40px_-12px_rgba(15,23,42,0.6)] transition-transform active:scale-[0.99]"
      >
        <ShoppingBag size={18} aria-hidden="true" className="shrink-0 text-white/70" />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-white/70">
            Ver la cuenta · {renglones}
          </span>
          <span className="block font-display text-lg font-bold tabular-nums">
            {formatearPesos(totalCentavos)}
          </span>
        </span>
        <ChevronDown size={18} aria-hidden="true" className="shrink-0" />
      </button>
    </div>
  );
}
