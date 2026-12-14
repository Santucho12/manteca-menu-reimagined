import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type Columna<T> = {
  titulo: string;
  celda: (fila: T) => ReactNode;
  /** El ancho de la columna en la grilla: "minmax(0,1fr)" si no se dice. */
  ancho?: string;
};

type Props<T> = {
  etiqueta: string;
  filas: T[];
  clave: (fila: T) => string;
  columnas: Columna<T>[];
  /** Si devuelve una dirección, toda la fila lleva ahí. */
  enlace?: (fila: T) => string | undefined;
  /** Cómo se ve cada fila en el celular y la tablet, donde no entran las columnas. */
  tarjeta: (fila: T) => ReactNode;
  apagada?: (fila: T) => boolean;
  /** Clases propias de una fila, para distinguirla del resto. */
  clase?: (fila: T) => string | undefined;
  /** Una franja que va antes de una fila (por ejemplo, el corte de un turno), o nada. */
  franja?: (fila: T, anterior: T | undefined) => ReactNode;
  /** Un renglón debajo de la fila, a todo su ancho (pedido 223), o nada. */
  debajo?: (fila: T) => ReactNode;
};

const plantilla = (anchos: string[], conFlecha: boolean): CSSProperties => ({
  gridTemplateColumns: [...anchos, ...(conFlecha ? ['16px'] : [])].join(' '),
});

// Todo centrado en su columna y en letra chica (Santiago, 2026-11-21).
const CENTRADA = 'flex min-w-0 flex-wrap items-center justify-center gap-1 text-center';

function Celda({
  primera,
  href,
  children,
}: {
  primera: boolean;
  href?: string;
  children: ReactNode;
}) {
  const clases = cn(
    CENTRADA,
    'text-[13px]',
    primera ? 'font-semibold text-slate-900' : 'text-slate-600',
  );
  if (!primera || !href) {
    return (
      <div role="cell" className={clases}>
        {children}
      </div>
    );
  }
  return (
    <div role="cell" className={clases}>
      <Link
        href={href}
        className="min-w-0 after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none"
      >
        {children}
      </Link>
    </div>
  );
}

type PropsDeFilaDeColumnas<T> = {
  fila: T;
  columnas: Columna<T>[];
  estilo: CSSProperties;
  href: string | undefined;
  clases: string;
  debajo: ReactNode;
};

/** Una fila de la computadora: sus celdas y, si hay, un renglón debajo a todo el ancho. */
function FilaDeColumnas<T>({
  fila,
  columnas,
  estilo,
  href,
  clases,
  debajo,
}: PropsDeFilaDeColumnas<T>) {
  return (
    <div role="row" style={estilo} className={clases}>
      {columnas.map((c, i) => (
        <Celda key={c.titulo} primera={i === 0} href={href}>
          {c.celda(fila)}
        </Celda>
      ))}
      {href ? (
        <ChevronRight
          size={16}
          aria-hidden="true"
          className="text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500"
        />
      ) : null}
      {debajo ? (
        <div role="cell" aria-colspan={columnas.length} className="col-span-full -mt-1.5">
          {debajo}
        </div>
      ) : null}
    </div>
  );
}

/** Una tabla de columnas en la computadora y filas-tarjeta en el celular. */
export function Tabla<T>({
  etiqueta,
  filas,
  clave,
  columnas,
  enlace,
  tarjeta,
  apagada,
  franja,
  clase,
  debajo,
}: Props<T>) {
  const estilo = plantilla(
    columnas.map((c) => c.ancho ?? 'minmax(0,1fr)'),
    Boolean(enlace),
  );
  return (
    <>
      <ul aria-label={etiqueta} className="space-y-0.5 px-3 md:px-4 lg:hidden">
        {filas.map((f, i) => (
          <Fragment key={clave(f)}>
            {franja?.(f, filas[i - 1])}
            {tarjeta(f)}
          </Fragment>
        ))}
      </ul>
      <div role="table" aria-label={etiqueta} className="hidden px-3 lg:block">
        <div
          role="row"
          style={estilo}
          // Fijo arriba al bajar: los títulos de las columnas no se pierden (Santiago, 2026-11-22).
          className="sticky top-0 z-20 grid items-center gap-3 border-b border-slate-100 bg-white/95 px-3 pb-2.5 pt-2.5 text-[11px] font-medium text-slate-400 backdrop-blur-sm"
        >
          {columnas.map((c) => (
            <div key={c.titulo} role="columnheader" className={CENTRADA}>
              {c.titulo}
            </div>
          ))}
        </div>
        <div role="rowgroup" className="space-y-0.5 pt-1.5">
          {filas.map((f, i) => (
            <Fragment key={clave(f)}>
              {franja?.(f, filas[i - 1])}
              <FilaDeColumnas
                fila={f}
                columnas={columnas}
                estilo={estilo}
                href={enlace?.(f)}
                clases={cn(
                  'group relative grid min-h-[50px] items-center gap-3 rounded-2xl px-3 py-2 transition-colors hover:bg-slate-50',
                  apagada?.(f) && 'opacity-60',
                  clase?.(f),
                )}
                debajo={debajo?.(f)}
              />
            </Fragment>
          ))}
        </div>
      </div>
    </>
  );
}
