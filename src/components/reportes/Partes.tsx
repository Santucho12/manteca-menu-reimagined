import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Paginado } from '@/components/bento/Filas';
import { Bloque, type Ancho } from '@/components/bento/Grilla';
import type { Tono } from '@/components/bento/tonos';
import { enlaceDeReporte, type PeriodosDelReporte } from '@/lib/reportes/periodos';

type PropsDePaginas = {
  ruta: string;
  periodos: PeriodosDelReporte;
  pagina: number;
  paginas: number;
  /** Lo propio del apartado que la página conserva, como la vista de Productos. */
  extra?: Record<string, string>;
};

/** Las páginas de un reporte, conservando el período. */
export function PaginasDeReporte({ ruta, periodos, pagina, paginas, extra }: PropsDePaginas) {
  if (paginas <= 1) return null;
  return (
    <div className="px-6 pb-4 pt-3 md:px-7">
      <Paginado
        pagina={pagina}
        ultima={paginas}
        enlaceA={(numero) =>
          enlaceDeReporte(ruta, { actual: periodos.actual, pagina: numero, extra })
        }
      />
    </div>
  );
}

type PropsDeVerTodos = {
  ruta: string;
  periodos: PeriodosDelReporte;
  bloque: string;
  escondidas: number;
  total: number;
  extra?: Record<string, string>;
};

/** «Ver todos (N)»: abre el bloque entero, sin perder el período. */
export function VerTodos({ ruta, periodos, bloque, escondidas, total, extra }: PropsDeVerTodos) {
  if (escondidas === 0) return null;
  return (
    <div className="flex justify-center px-6 pb-2 pt-1">
      <Link
        href={enlaceDeReporte(ruta, { actual: periodos.actual, abrir: bloque, extra })}
        scroll={false}
        className="rounded-full px-4 py-2 text-[13px] font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
      >
        Ver todos ({total})
      </Link>
    </div>
  );
}

type PropsDeBloque = {
  titulo: string;
  nota?: string;
  icono: LucideIcon;
  tono: Tono;
  accion?: ReactNode;
  ancho?: Ancho;
  children: ReactNode;
};

/** Un bloque de reporte sin relleno: tablas y gráficos llegan al borde. */
export function BloqueDeReporte({
  titulo,
  nota,
  icono,
  tono,
  accion,
  ancho,
  children,
}: PropsDeBloque) {
  return (
    <Bloque
      lleno
      ancho={ancho}
      titulo={titulo}
      nota={nota}
      icono={icono}
      tono={tono}
      accion={accion}
    >
      {children}
    </Bloque>
  );
}
