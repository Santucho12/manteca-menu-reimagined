'use client';

import { ArrowRight, History } from 'lucide-react';
import type { EdicionDeVenta } from '@/lib/ventas/historialDeEdiciones';
import { useState } from 'react';
import { Ventana } from './Ventana';

function Cambio({ campo, antes, despues }: EdicionDeVenta['cambios'][number]) {
  return (
    <li className="rounded-2xl bg-slate-50 px-4 py-3">
      <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">{campo}</p>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">
        <span className="text-slate-500 line-through decoration-slate-300">{antes}</span>
        <ArrowRight size={14} aria-hidden="true" className="shrink-0 text-slate-400" />
        <span className="text-slate-900">{despues}</span>
      </p>
    </li>
  );
}

function Edicion({ e }: { e: EdicionDeVenta }) {
  return (
    <li className="space-y-3">
      <p className="text-sm font-semibold text-slate-900">
        {e.fecha} · {e.persona}
      </p>
      <p className="text-[13px] text-slate-500">Motivo: {e.motivo}</p>
      {e.cambios.length > 0 ? (
        <ul className="space-y-2">
          {e.cambios.map((c) => (
            <Cambio key={c.campo} {...c} />
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-slate-500">No cambió nada de lo que se ve acá.</p>
      )}
    </li>
  );
}

/** El botón «Ver qué se editó»: abre una ventana con cada edición, su motivo y el antes y el después. */
export function HistorialDeEdiciones({ ediciones }: { ediciones: EdicionDeVenta[] }) {
  const [abierta, setAbierta] = useState(false);
  if (ediciones.length === 0) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierta(true)}
        className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-full bg-slate-100 px-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-200"
      >
        <History size={14} aria-hidden="true" />
        Ver qué se editó
      </button>
      <Ventana
        abierta={abierta}
        cerrar={() => setAbierta(false)}
        titulo="Qué se editó"
        nota="Lo que cambió en cada edición."
        icono={History}
        tono="violeta"
        ancha
      >
        <ol className="space-y-6">
          {ediciones.map((e) => (
            <Edicion key={e.fecha} e={e} />
          ))}
        </ol>
      </Ventana>
    </>
  );
}
