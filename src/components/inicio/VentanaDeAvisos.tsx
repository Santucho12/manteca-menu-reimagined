'use client';

import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { Aviso } from '@/lib/inicio/avisos';
import { useBloquearElFondo } from '@/lib/panel/ventanas';
import {
  gruposDeAvisos,
  pestanasDeAvisos,
  type PestanaDeAvisos,
} from '@/lib/inicio/gruposDeAvisos';
import { FilaDeAviso } from './FilaDeAviso';

type Props = {
  avisos: Aviso[];
  descartar: (aviso: Aviso) => void;
  descartarTodos: (avisos: Aviso[]) => void;
  cerrar: () => void;
};

// Eliminar todo pregunta antes, en el mismo lugar del botón.
function BotonDeEliminarTodo({ total, si }: { total: number; si: () => void }) {
  const [seguro, setSeguro] = useState(false);
  if (!seguro) {
    return (
      <button
        type="button"
        onClick={() => setSeguro(true)}
        className="flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-bold text-slate-600 shadow-xs transition-all hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 active:scale-95"
      >
        <Trash2 size={15} aria-hidden="true" />
        Eliminar todos por hoy
      </button>
    );
  }
  return (
    <span className="flex h-10 items-center gap-2 rounded-full bg-rose-50 pl-4 pr-1 text-sm font-bold text-rose-800">
      ¿Eliminar los {total}?
      <button
        type="button"
        onClick={si}
        className="h-8 rounded-full bg-rose-600 px-4 text-white transition-colors hover:bg-rose-700"
      >
        Sí, eliminar
      </button>
      <button
        type="button"
        onClick={() => setSeguro(false)}
        className="h-8 rounded-full px-3 text-slate-600 hover:bg-white"
      >
        No
      </button>
    </span>
  );
}

// Los filtros por sección, con su cantidad: "Todos" y una pastilla por cada módulo, aunque esté en 0.
function Filtros({ pestanas, total, elegido, elegir }: FiltrosProps) {
  const pastilla = (activa: boolean) =>
    `h-9 rounded-full px-4 text-sm font-bold transition-colors ${activa ? 'bg-foreground text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`;
  return (
    <div className="flex flex-wrap gap-2 border-b border-border px-5 pb-4 sm:px-8">
      <button type="button" className={pastilla(elegido === null)} onClick={() => elegir(null)}>
        Todos · {total}
      </button>
      {pestanas.map((p) => (
        <button
          key={p.clave}
          type="button"
          className={`${pastilla(elegido === p.clave)} ${p.cantidad === 0 && elegido !== p.clave ? 'opacity-50' : ''}`}
          onClick={() => elegir(p.clave)}
        >
          {p.titulo} · {p.cantidad}
        </button>
      ))}
    </div>
  );
}

type FiltrosProps = {
  pestanas: PestanaDeAvisos[];
  total: number;
  elegido: string | null;
  elegir: (clave: string | null) => void;
};

/** La lista entera de "Para atender", agrupada por sección y con el detalle de cada aviso. */
export function VentanaDeAvisos({ avisos, descartar, descartarTodos, cerrar }: Props) {
  useBloquearElFondo(true);
  const [elegido, elegir] = useState<string | null>(null);
  const grupos = gruposDeAvisos(avisos);
  const vistos = grupos.filter((g) => elegido === null || g.clave === elegido);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-md"
      onClick={cerrar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="todos-los-avisos"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-3xl bg-white shadow-2xl"
      >
        {/* En el celular, Eliminar todos baja a su propio renglón: al lado del título lo dejaba
            sin lugar (pedido 206). */}
        <div className="flex flex-wrap items-start gap-x-4 gap-y-3 px-5 pb-5 pt-6 sm:px-8 sm:pt-7">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertTriangle size={22} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="todos-los-avisos"
              className="font-display text-2xl font-extrabold tracking-tight text-foreground"
            >
              Para atender · {avisos.length}
            </h2>
            <p className="mt-0.5 text-sm font-medium text-muted-foreground">
              Lo que espera que lo revises hoy, ordenado por sección.
            </p>
          </div>
          <div className="max-sm:order-last max-sm:basis-full">
            <BotonDeEliminarTodo total={avisos.length} si={() => descartarTodos(avisos)} />
          </div>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={cerrar}
            className="grid size-10 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-xs transition-all hover:bg-slate-100 hover:text-slate-900 active:scale-95"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <Filtros
          pestanas={pestanasDeAvisos(avisos)}
          total={avisos.length}
          elegido={elegido}
          elegir={elegir}
        />
        <div className="space-y-7 overflow-y-auto bg-slate-50/60 px-4 py-5 sm:px-8 sm:py-6">
          {vistos.length === 0 && elegido !== null ? (
            <p className="rounded-2xl bg-white px-6 py-10 text-center text-sm font-semibold text-slate-500 ring-1 ring-slate-100">
              Nada para atender en{' '}
              {pestanasDeAvisos(avisos).find((p) => p.clave === elegido)?.titulo}.
            </p>
          ) : null}
          {vistos.map((grupo) => (
            <section key={grupo.clave} aria-label={grupo.titulo}>
              <h3 className="mb-3 text-xs font-bold uppercase tracking-widest text-slate-500">
                {grupo.titulo}
              </h3>
              <ul className="space-y-3">
                {grupo.avisos.map((aviso) => (
                  <FilaDeAviso key={aviso.texto} aviso={aviso} descartar={descartar} conDetalle />
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
