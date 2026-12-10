'use client';

import { ChevronDown } from 'lucide-react';
import Form from 'next/form';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Los filtros en píldoras: cada cambio vuelve a pedir la pantalla, sin botón. */
export function Filtros({
  accion,
  children,
  ocultos = {},
}: {
  accion: string;
  children: ReactNode;
  ocultos?: Record<string, string>;
}) {
  return (
    <Form
      action={accion}
      // Filtrar no mueve la pantalla: la lista cambia donde se la está mirando (pedido 188).
      scroll={false}
      role="search"
      onChange={(evento) => evento.currentTarget.requestSubmit()}
      className="flex flex-wrap items-center gap-2"
    >
      {Object.entries(ocultos).map(([nombre, valor]) => (
        <input key={nombre} type="hidden" name={nombre} value={valor} />
      ))}
      {children}
    </Form>
  );
}

const PILDORA =
  'relative inline-flex h-10 pointer-coarse:h-11 items-center gap-2 rounded-full bg-white pl-4 pr-3 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 transition-all hover:ring-slate-300 hover:shadow-md focus-within:ring-2 focus-within:ring-slate-900';

type Opcion = { valor: string; texto: string };
type PropsDeSeleccion = {
  name: string;
  etiqueta: string;
  opciones: Opcion[];
  valor: string;
  /** En una franja de color, elegida se aclara en lugar de oscurecerse (pedido 198). */
  sobreColor?: boolean;
};

const ELEGIDA = 'bg-slate-900 text-white ring-slate-900 hover:ring-slate-900';
const ELEGIDA_SOBRE_COLOR = 'bg-white/20 text-white ring-white/60 hover:ring-white/80';

/** Un desplegable en píldora; elegido, se pinta oscuro para que se note el filtro. */
export function PildoraDeSeleccion(props: PropsDeSeleccion) {
  const { name, etiqueta, opciones, valor, sobreColor = false } = props;
  const elegida = valor !== '';
  return (
    <label className={cn(PILDORA, elegida && (sobreColor ? ELEGIDA_SOBRE_COLOR : ELEGIDA))}>
      <span className="sr-only">{etiqueta}</span>
      <select
        name={name}
        defaultValue={valor}
        aria-label={etiqueta}
        className="selector-del-panel cursor-pointer appearance-none bg-transparent pr-5 pointer-coarse:leading-11 outline-none [&>option]:text-slate-900"
      >
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
      <ChevronDown
        size={15}
        aria-hidden="true"
        className="pointer-events-none absolute right-3 opacity-60"
      />
    </label>
  );
}
