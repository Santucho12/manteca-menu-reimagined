import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

const BASE =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-all duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45';

const ESTILOS = {
  // Lo que cobra, guarda o confirma algo que está bien.
  principal:
    'bg-emerald-600 text-white shadow-[0_10px_24px_-10px_rgba(5,150,105,0.7)] hover:bg-emerald-500',
  // La acción principal que no es de plata.
  oscuro:
    'bg-slate-900 text-white shadow-[0_10px_24px_-12px_rgba(15,23,42,0.7)] hover:bg-slate-800',
  suave: 'bg-white text-slate-800 ring-1 ring-slate-200 hover:ring-slate-300 hover:shadow-md',
  // Cancelar, eliminar, anular: en rojo (Santiago, 2026-11-21).
  peligro:
    'bg-rose-600 text-white shadow-[0_10px_24px_-12px_rgba(225,29,72,0.7)] hover:bg-rose-500',
  cancelar: 'bg-rose-50 text-rose-700 hover:bg-rose-100',
  fantasma: 'text-slate-600 hover:bg-slate-100',
} as const;
export type EstiloDeBoton = keyof typeof ESTILOS;

const TAMANOS = {
  // Con el dedo, 44 px: se toca sin errarle (pedido 210).
  chico: 'h-9 px-3.5 text-[13px] pointer-coarse:h-11',
  normal: 'h-11 px-5 text-sm',
  grande: 'h-14 px-7 text-base',
};
type Tamano = keyof typeof TAMANOS;

type Comunes = {
  estilo?: EstiloDeBoton;
  tamano?: Tamano;
  icono?: LucideIcon;
  ancho?: boolean;
  children: ReactNode;
};

const clases = (estilo: EstiloDeBoton, tamano: Tamano, ancho?: boolean, extra?: string) =>
  cn(BASE, ESTILOS[estilo], TAMANOS[tamano], ancho && 'w-full', extra);

/** Un botón en píldora con su ícono. */
export function Boton({
  estilo = 'suave',
  tamano = 'normal',
  icono: Icono,
  ancho,
  children,
  className,
  type = 'button',
  ...resto
}: Comunes & ComponentProps<'button'>) {
  return (
    <button type={type} className={clases(estilo, tamano, ancho, className)} {...resto}>
      {Icono ? (
        <Icono size={tamano === 'chico' ? 15 : 17} strokeWidth={2.2} aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}

/** Lo mismo, pero lleva a otra pantalla. */
export function BotonEnlace({
  estilo = 'suave',
  tamano = 'normal',
  icono: Icono,
  ancho,
  children,
  href,
}: Comunes & { href: string }) {
  return (
    <Link href={href} className={clases(estilo, tamano, ancho)}>
      {Icono ? (
        <Icono size={tamano === 'chico' ? 15 : 17} strokeWidth={2.2} aria-hidden="true" />
      ) : null}
      {children}
    </Link>
  );
}
