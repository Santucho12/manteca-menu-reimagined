import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { columnasDeLaFila } from '@/lib/panel/columnasDeLaFila';
import { cn } from '@/lib/utils';
import { TONOS, type Tono } from './tonos';

/** El bloquecito de la izquierda de una fila: dos renglones (hora y fecha) o un ícono. */
export function Ficha({
  arriba,
  abajo,
  icono: Icono,
  tono = 'apagado',
}: {
  arriba?: string;
  abajo?: string;
  icono?: LucideIcon;
  tono?: Tono;
}) {
  return (
    <span
      className={cn(
        'grid size-14 shrink-0 place-items-center rounded-2xl text-center',
        TONOS[tono].suave,
        TONOS[tono].texto,
      )}
    >
      {Icono ? (
        <Icono size={20} strokeWidth={2.2} aria-hidden="true" />
      ) : (
        <span className="leading-tight">
          <span className="block font-display text-[15px] font-bold tabular-nums">{arriba}</span>
          {abajo ? (
            <span className="block text-[10px] font-semibold opacity-75">{abajo}</span>
          ) : null}
        </span>
      )}
    </span>
  );
}

type PropsDeFila = {
  /** Si tiene, toda la fila lleva ahí. */
  href?: string;
  ficha: ReactNode;
  titulo: ReactNode;
  detalle?: ReactNode;
  chips?: ReactNode;
  derecha?: ReactNode;
  /** Botones propios de la fila: quedan por encima del enlace. */
  acciones?: ReactNode;
  /** Varios botones: van debajo del texto, para no dejarlo sin lugar (pedido 124). */
  accionesAbajo?: ReactNode;
  apagada?: boolean;
  className?: string | undefined;
};

/**
 * Una fila de lista: la ficha, qué es, sus chips y, a la derecha, el monto. En el celular, el
 * monto y los botones van debajo del texto y el nombre baja de renglón: a la derecha le dejaban
 * sin lugar, se cortaba y el monto tapaba sus etiquetas (pedidos 206 y 218).
 */
export function Fila({
  href,
  ficha,
  titulo,
  detalle,
  chips,
  derecha,
  acciones,
  accionesAbajo,
  apagada,
  className,
}: PropsDeFila) {
  return (
    <li
      style={{ gridTemplateColumns: columnasDeLaFila({ flecha: !!href }) }}
      className={cn(
        'group relative grid items-center gap-x-4 gap-y-2 rounded-[20px] px-3 py-3 transition-colors hover:bg-slate-50 sm:flex',
        accionesAbajo && 'sm:flex-wrap',
        apagada && 'opacity-60',
        className,
      )}
    >
      {ficha}
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-[15px] font-semibold wrap-break-word text-slate-900">
          {href ? (
            <Link
              href={href}
              className="after:absolute after:inset-0 after:rounded-[20px] focus-visible:outline-none"
            >
              {titulo}
            </Link>
          ) : (
            titulo
          )}
        </p>
        {detalle ? <p className="text-[13px] wrap-break-word text-slate-500">{detalle}</p> : null}
        {chips ? <div className="flex flex-wrap gap-1.5 pt-0.5">{chips}</div> : null}
      </div>
      {derecha ? (
        <div className="shrink-0 text-right max-sm:col-start-2 max-sm:row-start-2 max-sm:text-left">
          {derecha}
        </div>
      ) : null}
      {/* Debajo del texto y, en el celular, también del monto: el monto va antes que el botón
          (pedido 218). En la tablet ocupa su propio renglón, a la altura del texto. */}
      {accionesAbajo ? (
        <div
          className={cn(
            'relative z-10 flex flex-wrap items-center gap-2 max-sm:col-start-2 sm:order-last sm:basis-full sm:pl-18',
            derecha ? 'max-sm:row-start-3' : 'max-sm:row-start-2',
          )}
        >
          {accionesAbajo}
        </div>
      ) : null}
      {acciones ? (
        <div
          className={cn(
            'relative z-10 flex shrink-0 flex-wrap items-center gap-2 max-sm:col-[2/-1]',
            derecha ? 'max-sm:row-start-3' : 'max-sm:row-start-2',
          )}
        >
          {acciones}
        </div>
      ) : null}
      {href ? (
        <ChevronRight
          size={18}
          aria-hidden="true"
          className="shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500"
        />
      ) : null}
    </li>
  );
}

/** La lista de filas, adentro de un bloque. */
export function Filas({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <ul aria-label={etiqueta} className="space-y-0.5 px-3 md:px-4">
      {children}
    </ul>
  );
}

/** El monto a la derecha de una fila, con una línea chica debajo. */
export function Monto({
  valor,
  nota,
  tachado,
  tono,
}: {
  valor: string;
  nota?: ReactNode;
  tachado?: boolean;
  tono?: Tono;
}) {
  return (
    <>
      <span
        className={cn(
          'block font-display text-[17px] font-bold tabular-nums text-slate-900',
          tachado && 'text-slate-400 line-through',
          tono && TONOS[tono].texto,
        )}
      >
        {valor}
      </span>
      {nota ? <span className="block text-xs text-slate-500">{nota}</span> : null}
    </>
  );
}

type PropsDePaginado = { pagina: number; ultima: number; enlaceA: (pagina: number) => string };

/** Anterior y siguiente, con la página en el medio. Con una sola página, nada. */
export function Paginado({ pagina, ultima, enlaceA }: PropsDePaginado) {
  if (ultima <= 1) return null;
  const flecha =
    'grid size-10 place-items-center rounded-full bg-white text-slate-700 ring-1 ring-slate-200 transition-all hover:shadow-md pointer-coarse:size-11';
  return (
    <nav aria-label="Páginas" className="flex items-center justify-center gap-3">
      {pagina > 1 ? (
        <Link href={enlaceA(pagina - 1)} aria-label="Página anterior" className={flecha}>
          <ChevronLeft size={18} aria-hidden="true" />
        </Link>
      ) : null}
      <span className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-600 ring-1 ring-slate-200">
        Página {pagina} de {ultima}
      </span>
      {pagina < ultima ? (
        <Link href={enlaceA(pagina + 1)} aria-label="Página siguiente" className={flecha}>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      ) : null}
    </nav>
  );
}
