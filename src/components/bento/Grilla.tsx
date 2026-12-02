import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { FLOTA, TONOS, type Tono } from './tonos';

/**
 * En la tablet (6 columnas) los bloques de media fila van de a dos: uno que queda solo (después de
 * uno de fila entera, o primero y antes de uno de fila entera) ocupa toda su fila, sin media fila
 * vacía (Santiago, 2026-12-01, pedido 206). Un envoltorio de fila entera lleva `bloque-lleno`.
 */
const SOLO_EN_LA_TABLET =
  'bloque-medio md:max-xl:[.bloque-lleno+&:not(:has(+.bloque-medio))]:col-span-6 md:max-xl:[&:first-child:has(+.bloque-lleno)]:col-span-6';

const ANCHOS = {
  completo: 'bloque-lleno md:col-span-6 xl:col-span-12',
  dosTercios: 'bloque-lleno md:col-span-6 xl:col-span-8',
  mitad: `${SOLO_EN_LA_TABLET} md:col-span-3 xl:col-span-6`,
  tercio: `${SOLO_EN_LA_TABLET} md:col-span-3 xl:col-span-4`,
  cuarto: `${SOLO_EN_LA_TABLET} md:col-span-3 xl:col-span-3`,
} as const;
export type Ancho = keyof typeof ANCHOS;

/** Las clases de la grilla, para un formulario que reparte sus campos en bloques. */
export const CLASES_DE_GRILLA =
  'grid grid-cols-1 items-start gap-4 md:grid-cols-6 md:gap-5 xl:grid-cols-12';

/** La grilla bento: los bloques se acomodan en 12 columnas en la computadora y en una en el celular. */
export function Grilla({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn(CLASES_DE_GRILLA, className)}>{children}</div>;
}

/** El color de la franja, con la regla de siempre: verde lo que está bien, rojo lo que está mal. */
type ColorDeFranja = 'bien' | 'mal';

type PropsDeBloque = {
  /** Para bajar hasta el bloque. */
  id?: string | undefined;
  ancho?: Ancho;
  titulo?: string;
  nota?: string;
  icono?: LucideIcon;
  tono?: Tono;
  /** En lugar del ícono: algo propio, como el emoji de una categoría del menú. */
  marca?: ReactNode;
  /** Arriba a la derecha: un botón, un filtro, un contador. Si no entra, baja debajo del título. */
  accion?: ReactNode;
  /** Sin relleno: para listas que llegan al borde del bloque. */
  lleno?: boolean;
  /** El encabezado en una franja de su color con letra blanca (pedido 198): va con `lleno`. */
  franja?: ColorDeFranja;
  /** Lo que acompaña al título, debajo: con `franja`, dentro de ella. */
  bajoElTitulo?: ReactNode;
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

/** Con `franja`, el encabezado va en una franja de ese color arriba del bloque (pedido 198). */
function Franja({ franja, children }: { franja: ColorDeFranja | undefined; children: ReactNode }) {
  if (!franja) return <>{children}</>;
  return <div className={cn('mb-3 rounded-t-[28px]', TONOS[franja].fuerte)}>{children}</div>;
}

/** Un bloque bento: blanco, muy redondeado, flotando con una sombra grande y suave. */
export function Bloque({
  id,
  ancho = 'completo',
  titulo,
  nota,
  icono,
  tono,
  marca,
  accion,
  lleno,
  franja,
  bajoElTitulo,
  className,
  children,
}: PropsDeBloque) {
  return (
    <section
      id={id}
      aria-label={titulo}
      className={cn(
        'min-w-0 rounded-[28px] bg-white',
        FLOTA,
        ANCHOS[ancho],
        lleno ? 'pb-2' : 'p-6 md:p-7',
        className,
      )}
    >
      <Franja franja={franja}>
        {titulo ? (
          // Si lo de arriba a la derecha no entra al lado del título, baja a su propio renglón:
          // al lado lo dejaba apretado en el celular (pedido 206).
          <header
            className={cn(
              'mb-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-4',
              lleno && 'px-6 pt-6 md:px-7',
            )}
          >
            <div className="flex min-w-0 flex-1 basis-48 items-center gap-3">
              {marca ?? (icono ? <IconoDeBloque icono={icono} tono={tono} /> : null)}
              <div className="min-w-0">
                <h2
                  className={cn(
                    'font-display text-lg font-bold tracking-tight',
                    franja ? 'text-white' : 'text-slate-900',
                  )}
                >
                  {titulo}
                </h2>
                {nota ? (
                  <p className={cn('text-[13px]', franja ? 'text-white/90' : 'text-slate-500')}>
                    {nota}
                  </p>
                ) : null}
              </div>
            </div>
            {accion}
          </header>
        ) : null}
        {bajoElTitulo}
      </Franja>
      {children}
    </section>
  );
}
