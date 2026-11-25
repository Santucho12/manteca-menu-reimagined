import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Paginado } from '@/components/bento/Filas';
import { Bloque } from '@/components/bento/Grilla';
import type { Tono } from '@/components/bento/tonos';
import { enlaceDeReporte, type PeriodosDelReporte } from '@/lib/reportes/periodos';

/** La comparación que se lleva en los enlaces: solo si se eligió a mano. */
export const comparacionDelEnlace = (periodos: PeriodosDelReporte) =>
  periodos.comparacionElegida ? periodos.comparacion : null;

type PropsDePaginas = {
  ruta: string;
  periodos: PeriodosDelReporte;
  pagina: number;
  paginas: number;
};

/** Las páginas de un reporte, conservando el período y la comparación. */
export function PaginasDeReporte({ ruta, periodos, pagina, paginas }: PropsDePaginas) {
  if (paginas <= 1) return null;
  return (
    <div className="px-6 pb-4 pt-3 md:px-7">
      <Paginado
        pagina={pagina}
        ultima={paginas}
        enlaceA={(numero) =>
          enlaceDeReporte(ruta, {
            actual: periodos.actual,
            comparacion: comparacionDelEnlace(periodos),
            pagina: numero,
          })
        }
      />
    </div>
  );
}

type PropsDeBloque = {
  titulo: string;
  nota?: string;
  icono: LucideIcon;
  tono: Tono;
  accion?: ReactNode;
  children: ReactNode;
};

/** Un bloque de reporte a todo el ancho, sin relleno: tablas y gráficos llegan al borde. */
export function BloqueDeReporte({ titulo, nota, icono, tono, accion, children }: PropsDeBloque) {
  return (
    <Bloque lleno titulo={titulo} nota={nota} icono={icono} tono={tono} accion={accion}>
      {children}
    </Bloque>
  );
}
