'use client';

import { AlertTriangle } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Aviso } from '@/lib/inicio/avisos';
import { avisosALaVista } from '@/lib/inicio/avisosALaVista';
import { useDescartados } from '@/lib/inicio/useDescartados';
import { FilaDeAviso } from './FilaDeAviso';
import { SOMBRA_DE_INICIO } from './sombraDeInicio';
import { VerTodosLosAvisos } from './VerTodosLosAvisos';

type Props = {
  avisos: Aviso[];
  /** Todos a la vista, sin «Ver todos»: cuando la tarjeta es toda la pantalla. */
  todos?: boolean;
  /** Lo que se ve si no hay nada para atender; sin esto, la tarjeta no aparece. */
  vacio?: ReactNode;
};

/** Lo que hay que atender; cada aviso lleva a donde se resuelve. */
export function Avisos({ avisos, todos = false, vacio = null }: Props) {
  const { quedan, descartar, descartarTodos } = useDescartados(avisos);
  if (quedan.length === 0) return vacio;
  const { visibles, ocultos } = todos ? { visibles: quedan, ocultos: 0 } : avisosALaVista(quedan);
  return (
    <section
      aria-labelledby="avisos"
      className={`h-full flex flex-col rounded-2xl border border-border bg-card overflow-hidden ${SOMBRA_DE_INICIO}`}
    >
      <h2
        id="avisos"
        className="flex items-center gap-2 px-6 py-4 border-b border-border text-[10px] text-rose-700 font-bold uppercase tracking-widest"
      >
        <AlertTriangle size={16} aria-hidden="true" className="text-rose-600" />
        Para atender
        <span className="ml-auto rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-bold text-white">
          {quedan.length}
        </span>
      </h2>
      <ul
        data-lenis-prevent
        className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto px-3 py-2"
      >
        {visibles.map((aviso) => (
          <FilaDeAviso key={aviso.texto} aviso={aviso} descartar={descartar} conDetalle={todos} />
        ))}
      </ul>
      {ocultos > 0 ? (
        <VerTodosLosAvisos
          avisos={quedan}
          ocultos={ocultos}
          descartar={descartar}
          descartarTodos={descartarTodos}
        />
      ) : null}
    </section>
  );
}
