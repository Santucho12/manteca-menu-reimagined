import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { FLOTA, TONOS, type Tono } from './tonos';

const ANCHOS = {
  completo: 'md:col-span-6 xl:col-span-12',
  dosTercios: 'md:col-span-6 xl:col-span-8',
  mitad: 'md:col-span-3 xl:col-span-6',
  tercio: 'md:col-span-3 xl:col-span-4',
  cuarto: 'md:col-span-3 xl:col-span-3',
} as const;
export type Ancho = keyof typeof ANCHOS;

/** Las clases de la grilla, para un formulario que reparte sus campos en bloques. */
export const CLASES_DE_GRILLA =
  'grid grid-cols-1 items-start gap-4 md:grid-cols-6 md:gap-5 xl:grid-cols-12';

/** La grilla bento: los bloques se acomodan en 12 columnas en la computadora y en una en el celular. */
export function Grilla({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn(CLASES_DE_GRILLA, className)}>{children}</div>;
}

type PropsDeBloque = {
  ancho?: Ancho;
  titulo?: string;
  nota?: string;
  icono?: LucideIcon;
  tono?: Tono;
  /** En lugar del ícono: algo propio, como el emoji de una categoría del menú. */
  marca?: ReactNode;
  /** Arriba a la derecha: un botón, un filtro, un contador. */
  accion?: ReactNode;
  /** Sin relleno: para listas que llegan al borde del bloque. */
  lleno?: boolean;
  className?: string;
  children?: ReactNode;
};

/** El ícono del bloque, en un círculo suave de su color. */
export function IconoDeBloque({
  icono: Icono,
  tono = 'apagado',
}: {
  icono: LucideIcon;
  tono?: Tono;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-full',
        TONOS[tono].suave,
        TONOS[tono].texto,
      )}
    >
      <Icono size={18} strokeWidth={2.2} />
    </span>
  );
}

/** Un bloque bento: blanco, muy redondeado, flotando con una sombra grande y suave. */
export function Bloque({
  ancho = 'completo',
  titulo,
  nota,
  icono,
  tono,
  marca,
  accion,
  lleno,
  className,
  children,
}: PropsDeBloque) {
  return (
    <section
      aria-label={titulo}
      className={cn(
        'min-w-0 rounded-[28px] bg-white',
        FLOTA,
        ANCHOS[ancho],
        lleno ? 'pb-2' : 'p-6 md:p-7',
        className,
      )}
    >
      {titulo ? (
        <header
          className={cn(
            'mb-5 flex items-center justify-between gap-3',
            lleno && 'px-6 pt-6 md:px-7',
          )}
        >
          <div className="flex min-w-0 items-center gap-3">
            {marca ?? (icono ? <IconoDeBloque icono={icono} tono={tono} /> : null)}
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold tracking-tight text-slate-900">
                {titulo}
              </h2>
              {nota ? <p className="text-[13px] text-slate-500">{nota}</p> : null}
            </div>
          </div>
          {accion}
        </header>
      ) : null}
      {children}
    </section>
  );
}
