import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Escena } from '@/components/bento/Escena';
import { Filtros } from '@/components/bento/Filtros';
import { Fecha, PildoraDePeriodo } from '@/components/bento/Periodo';
import { Volver } from '@/components/bento/Pildoras';
import {
  atajos,
  enlaceDeReporte,
  textoDePeriodo,
  type PeriodosDelReporte,
} from '@/lib/reportes/periodos';

type Props = {
  titulo: string;
  icono: LucideIcon;
  ruta: string;
  periodos: PeriodosDelReporte;
  hoy: string;
  /** Caja no compara con otro período. */
  conComparacion?: boolean;
  children: ReactNode;
};

/** Los atajos de período, en píldoras. */
function Atajos({ ruta, hoy }: { ruta: string; hoy: string }) {
  return (
    <nav aria-label="Atajos de período" className="flex flex-wrap gap-1.5">
      {atajos(hoy).map((a) => (
        <Link
          key={a.texto}
          href={enlaceDeReporte(ruta, { actual: a.periodo })}
          className="rounded-full bg-slate-100 px-3.5 py-1.5 text-[13px] font-semibold text-slate-600 transition-colors hover:bg-slate-200"
        >
          {a.texto}
        </Link>
      ))}
    </nav>
  );
}

const ENLACE =
  'rounded-full px-3 py-1.5 text-[13px] font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900';

/**
 * Con qué se compara. Por defecto, el período anterior, que sigue al que se elija; con «Elegir
 * otro», dos fechas propias que quedan hasta volver al anterior.
 */
function Comparacion({
  ruta,
  periodos,
  hoy,
}: {
  ruta: string;
  periodos: PeriodosDelReporte;
  hoy: string;
}) {
  const { actual, comparacion, comparacionElegida } = periodos;
  if (!comparacionElegida) {
    return (
      <Link href={enlaceDeReporte(ruta, { actual, comparacion })} className={ENLACE}>
        Comparar con otro período
      </Link>
    );
  }
  return (
    <div className="inline-flex flex-wrap items-center gap-1 rounded-[24px] bg-white p-1 ring-1 ring-slate-200">
      <span className="px-3 text-[13px] font-semibold text-slate-500">Comparar con</span>
      <Fecha name="cdesde" etiqueta="Desde" valor={comparacion.desde} maximo={comparacion.hasta} />
      <Fecha
        name="chasta"
        etiqueta="Hasta"
        valor={comparacion.hasta}
        minimo={comparacion.desde}
        maximo={hoy}
      />
      <Link href={enlaceDeReporte(ruta, { actual })} className={ENLACE}>
        Volver al anterior
      </Link>
    </div>
  );
}

/** El encabezado de todos los reportes: título, período, comparación y atajos. */
export function EscenaDeReporte({
  titulo,
  icono,
  ruta,
  periodos,
  hoy,
  conComparacion = true,
  children,
}: Props) {
  const comparado = conComparacion
    ? ` Comparado con el período ${textoDePeriodo(periodos.comparacion)}.`
    : '';
  return (
    <Escena
      titulo={titulo}
      subtitulo={`Período ${textoDePeriodo(periodos.actual)}.${comparado}`}
      icono={icono}
      arriba={<Volver href="/admin/reportes">Reportes</Volver>}
      ayuda="reportes"
    >
      <div className="space-y-5">
        <div className="space-y-3">
          <Filtros accion={ruta}>
            <PildoraDePeriodo
              desde={periodos.actual.desde}
              hasta={periodos.actual.hasta}
              hoy={hoy}
            />
            {conComparacion ? <Comparacion ruta={ruta} periodos={periodos} hoy={hoy} /> : null}
          </Filtros>
          <Atajos ruta={ruta} hoy={hoy} />
        </div>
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
