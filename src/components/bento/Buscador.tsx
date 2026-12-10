'use client';

import { LoaderCircle, Search } from 'lucide-react';
import { useBusquedaEnVivo } from '@/lib/panel/useBusquedaEnVivo';
import { cn } from '@/lib/utils';

type Props = {
  etiqueta: string;
  ruta: string;
  /** Los demás filtros de la URL, que la búsqueda conserva. */
  filtros?: Record<string, string>;
  valor?: string | null;
};

/** Un buscador en píldora que filtra la lista mientras se escribe (la URL lleva `q`). */
export function Buscador({ etiqueta, ruta, filtros = {}, valor }: Props) {
  const { buscar, pendiente } = useBusquedaEnVivo(ruta, filtros);
  const Icono = pendiente ? LoaderCircle : Search;
  return (
    <div className="relative min-w-56 flex-1" aria-busy={pendiente}>
      <Icono
        size={16}
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400',
          pendiente && 'animate-spin',
        )}
      />
      <input
        type="search"
        name="q"
        aria-label={etiqueta}
        placeholder={`${etiqueta}...`}
        defaultValue={valor ?? ''}
        onChange={(evento) => buscar(evento.target.value)}
        className="h-10 pointer-coarse:h-11 w-full rounded-full bg-white pl-10 pr-4 text-sm font-medium text-slate-900 ring-1 ring-slate-200 transition-all placeholder:text-slate-400 hover:ring-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
      />
    </div>
  );
}
