'use client';

import { CloudOff } from 'lucide-react';
import { useEffect } from 'react';
import { horaYDia } from '@/lib/auditoria/textos';
import type { AccionEnCola } from '@/lib/sinConexion/colaDeAcciones';
import { anotarQuien } from '@/lib/sinConexion/conCola';
import { tituloDeAccion, tituloDeLaCola } from '@/lib/sinConexion/textosDeLaCola';
import { useAcciones } from '@/lib/sinConexion/useAcciones';
import type { Persona } from '@/lib/vender/cola';
import { mandarAccion } from './accionesSinConexion';

function Fila({ accion, descartar }: { accion: AccionEnCola; descartar: () => void }) {
  const { hora, dia } = horaYDia(accion.guardadaEn);
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div>
        <p className="text-sm font-semibold text-slate-800">{tituloDeAccion(accion.nombre)}</p>
        <p className="text-xs text-slate-500">
          Guardado el {dia} a las {hora}
          {accion.por ? ` por ${accion.por.nombre}` : ''}
        </p>
        {accion.rechazo ? (
          <p className="mt-1 text-xs font-semibold text-rose-600">{accion.rechazo}</p>
        ) : null}
      </div>
      {accion.rechazo ? (
        <button
          type="button"
          onClick={descartar}
          className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
        >
          Descartar
        </button>
      ) : null}
    </li>
  );
}

/** Lo cargado sin internet en este equipo, que se manda solo al volver (pedido 248). */
export function PendientesDelEquipo({ quien }: { quien: Persona }) {
  useEffect(() => anotarQuien(quien), [quien]);
  const { cola, esperaVentas, descartar } = useAcciones(quien.id, mandarAccion);
  if (!cola.length) return null;
  return (
    <section
      aria-label="Guardado en este equipo"
      className="mx-auto mb-5 max-w-7xl rounded-3xl border border-slate-200 bg-white px-5 py-4 shadow-xs"
    >
      <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
        <CloudOff size={16} aria-hidden="true" />
        {tituloDeLaCola(cola)}
      </h2>
      {esperaVentas ? (
        <p className="mt-1 text-xs text-slate-500">
          Primero se mandan las ventas cobradas sin internet, desde Vender.
        </p>
      ) : null}
      <ul className="divide-y divide-slate-100">
        {cola.map((accion) => (
          <Fila key={accion.id} accion={accion} descartar={() => descartar(accion.id)} />
        ))}
      </ul>
    </section>
  );
}
