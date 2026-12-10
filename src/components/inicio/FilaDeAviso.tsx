'use client';

import {
  Calculator,
  CircleDollarSign,
  Package,
  Receipt,
  ShoppingBag,
  Trash2,
  TriangleAlert,
  Truck,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { Aviso } from '@/lib/inicio/avisos';
import { cn } from '@/lib/utils';
import { seccionDelAviso } from '@/lib/inicio/colorDelAviso';

const ICONOS: Record<string, LucideIcon> = {
  caja: CircleDollarSign,
  gastos: Receipt,
  ventas: ShoppingBag,
  usuarios: Users,
  costos: Calculator,
  menu: UtensilsCrossed,
  'materia-prima': Package,
  proveedores: Truck,
};

// El ícono de la sección del aviso, sin cuadrado: en rojo suave, para que no pese (Santiago, 2026-11-21).
function IconoDelAviso({ aviso, grande }: { aviso: Aviso; grande: boolean }) {
  const Icono = ICONOS[seccionDelAviso(aviso)] ?? TriangleAlert;
  if (!grande) return <Icono size={16} aria-hidden="true" className="shrink-0 text-rose-500" />;
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600">
      <Icono size={20} aria-hidden="true" />
    </span>
  );
}

type Props = {
  aviso: Aviso;
  descartar: (aviso: Aviso) => void;
  /** En la ventana de "Ver todos" cada aviso muestra su detalle. */
  conDetalle?: boolean;
};

// Antes de sacar el aviso pregunta si está seguro, en la misma fila (Santiago, 2026-11-20).
function Confirmar({ si, no }: { si: () => void; no: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-rose-50 px-3 py-2 text-sm">
      <span className="font-semibold text-rose-800">¿Eliminar este aviso por hoy?</span>
      <span className="flex shrink-0 gap-1.5">
        <button
          type="button"
          onClick={no}
          className="h-7 rounded-md px-2.5 text-xs font-bold text-muted-foreground hover:bg-white"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={si}
          className="h-7 rounded-md bg-rose-600 px-2.5 text-xs font-bold text-white hover:bg-rose-700"
        >
          Eliminar
        </button>
      </span>
    </div>
  );
}

/** Un aviso que lleva a donde se resuelve: toda la fila es el enlace; el tacho lo saca por hoy. */
export function FilaDeAviso({ aviso, descartar, conDetalle = false }: Props) {
  const [confirmando, setConfirmando] = useState(false);
  if (confirmando) {
    return (
      <li>
        <Confirmar si={() => descartar(aviso)} no={() => setConfirmando(false)} />
      </li>
    );
  }
  return (
    <li className="group relative">
      <Link
        href={aviso.enlace}
        className={cn(
          'flex items-center gap-3 rounded-lg py-2.5 pl-2 pr-10 pointer-coarse:pr-14 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50',
          conDetalle &&
            'gap-4 rounded-2xl border border-slate-200 bg-white py-3.5 pl-4 pr-14 text-base font-bold shadow-xs hover:border-slate-300 hover:shadow-md max-sm:flex-wrap',
        )}
      >
        <IconoDelAviso aviso={aviso} grande={conDetalle} />
        {/* En el celular, el botón del aviso baja debajo del texto: al lado lo dejaba sin lugar
            (pedido 206). */}
        <span className={cn('min-w-0 flex-1', conDetalle && 'max-sm:basis-[calc(100%-3.75rem)]')}>
          {aviso.texto}
          {conDetalle && aviso.detalle ? (
            <span className="mt-1 block text-sm font-medium text-muted-foreground">
              {aviso.detalle}
            </span>
          ) : null}
        </span>
        {conDetalle && aviso.accion ? (
          <span className="w-36 shrink-0 rounded-full bg-rose-600 px-4 py-2 text-center text-sm font-bold text-white shadow-sm transition-colors group-hover:bg-rose-700 max-sm:ml-15">
            {aviso.accion}
          </span>
        ) : null}
      </Link>
      <button
        type="button"
        aria-label={`Eliminar el aviso: ${aviso.texto}`}
        title="Eliminar por hoy"
        onClick={() => setConfirmando(true)}
        className={cn(
          'absolute right-1.5 top-1/2 grid -translate-y-1/2 place-items-center rounded-full p-1.5 text-slate-400 pointer-coarse:size-11 transition-opacity hover:bg-rose-50 hover:text-rose-600 focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100',
          conDetalle && 'right-3',
        )}
      >
        <Trash2 size={15} aria-hidden="true" />
      </button>
    </li>
  );
}
