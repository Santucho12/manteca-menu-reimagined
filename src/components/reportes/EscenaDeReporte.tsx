import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Escena } from '@/components/bento/Escena';
import { Filtros } from '@/components/bento/Filtros';
import { PildoraDePeriodo } from '@/components/bento/Periodo';
import { Volver } from '@/components/bento/Pildoras';
import { textoDePeriodo, type PeriodosDelReporte } from '@/lib/reportes/periodos';

type Props = {
  titulo: string;
  icono: LucideIcon;
  ruta: string;
  periodos: PeriodosDelReporte;
  hoy: string;
  /** Lo propio del apartado que se conserva al cambiar el período, como la vista de Productos. */
  conserva?: Record<string, string>;
  children: ReactNode;
};

/**
 * El encabezado de todos los reportes: título y período. Los atajos sueltos de abajo
 * (Este mes, Mes pasado, Últimos 7 días) se sacaron: repetían Hoy, Semana y Mes (pedido 122).
 */
export function EscenaDeReporte({ titulo, icono, ruta, periodos, hoy, conserva, children }: Props) {
  return (
    <Escena
      titulo={titulo}
      subtitulo={`Período ${textoDePeriodo(periodos.actual)}.`}
      icono={icono}
      arriba={<Volver href="/admin/reportes">Reportes</Volver>}
      ayuda="reportes"
    >
      <div className="space-y-5">
        <Filtros accion={ruta} ocultos={conserva}>
          <PildoraDePeriodo desde={periodos.actual.desde} hasta={periodos.actual.hasta} hoy={hoy} />
        </Filtros>
        {children}
      </div>
    </Escena>
  );
}

/** Cuando el período no tiene nada. */
export function SinDatos({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-[28px] bg-white px-6 py-14 text-center text-sm text-slate-500 shadow-[0_20px_50px_-30px_rgba(15,23,42,0.25)]">
      {children}
    </p>
  );
}
