'use client';

import { ChevronDown } from 'lucide-react';
import { Children, useState, type ReactNode } from 'react';
import { filasVisibles, textoDelDesplegable } from '@/lib/panel/desplegable';
import { cn } from '@/lib/utils';
import { Filas } from './Filas';

/** Filas que muestran las primeras 3; con más, una flecha abajo las despliega todas. */
export function FilasPlegables({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  const filas = Children.toArray(children);
  const texto = textoDelDesplegable(filas.length, abierto);
  return (
    <>
      <Filas etiqueta={etiqueta}>{filasVisibles(filas, abierto)}</Filas>
      {texto ? (
        <div className="mt-1 flex justify-center px-6 pb-2">
          <button
            type="button"
            aria-expanded={abierto}
            onClick={() => setAbierto(!abierto)}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            {texto}
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={cn('transition-transform duration-200', abierto && 'rotate-180')}
            />
          </button>
        </div>
      ) : null}
    </>
  );
}
