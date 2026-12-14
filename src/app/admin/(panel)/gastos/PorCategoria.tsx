'use client';

import { PieChart } from 'lucide-react';
import { useState } from 'react';
import { Chip } from '@/components/bento/Pildoras';
import { Ventana } from '@/components/bento/Ventana';
import { fechaParaMostrar, type FiltrosDeGastos } from '@/lib/gastos/pantalla';
import { conteoDeLaFila, gastosYNotas, type ResumenDeCategoria } from '@/lib/gastos/porCategoria';
import { anchoDeBarra } from '@/lib/gastos/tablero';
import { formatearPesos } from '@/lib/plata';
import { cn } from '@/lib/utils';

type Props = { resumen: ResumenDeCategoria[]; filtros: FiltrosDeGastos };

function GastosDeLaCategoria({ categoria }: { categoria: ResumenDeCategoria }) {
  return (
    <ul className="max-h-[50vh] divide-y divide-slate-100 overflow-y-auto">
      {categoria.gastos.map((gasto) => (
        <li key={gasto.id} className="flex items-center gap-3 py-3 text-sm">
          <span className="w-12 shrink-0 tabular-nums text-slate-500">
            {fechaParaMostrar(gasto.fecha).slice(0, 5)}
          </span>
          {/* Baja de renglón en vez de cortarse (pedido 211). */}
          <span className="min-w-0 flex-1 wrap-break-word text-slate-900">
            {gasto.descripcion ?? 'Sin descripción'}
          </span>
          <span className="shrink-0 font-semibold tabular-nums text-slate-900">
            {formatearPesos(gasto.montoCentavos)}
          </span>
        </li>
      ))}
    </ul>
  );
}

type PropsDeCategoria = {
  categoria: ResumenDeCategoria;
  ancho: number;
  activa: boolean;
};

/** Una categoría con su barra; tocarla abre sus gastos del mes. */
function Categoria({ categoria, ancho, activa }: PropsDeCategoria) {
  const [abierta, setAbierta] = useState(false);
  const conteo = conteoDeLaFila(categoria);
  return (
    <li>
      <button
        type="button"
        onClick={() => setAbierta(true)}
        className={cn(
          'w-full rounded-[18px] px-3 py-2.5 text-left transition-colors hover:bg-slate-50',
          activa && 'bg-violet-50/60 ring-1 ring-violet-200',
        )}
      >
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 wrap-break-word text-sm font-semibold text-slate-900">
            {categoria.nombre}
          </span>
          <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">
            {formatearPesos(categoria.totalCentavos)}
          </span>
        </span>
        <span className="mt-2 flex items-center gap-3">
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
            <span
              className="block h-full rounded-full bg-violet-500"
              style={{ width: `${ancho}%` }}
            />
          </span>
          {/* Las notas de crédito no son gastos: una píldora aparte, en el mismo renglón (pedido 224). */}
          {conteo.notas ? (
            <Chip tono="bien" className="shrink-0">
              {conteo.notas}
            </Chip>
          ) : null}
          <span className="w-16 shrink-0 text-right text-xs text-slate-500">{conteo.gastos}</span>
        </span>
      </button>
      <Ventana
        abierta={abierta}
        cerrar={() => setAbierta(false)}
        titulo={categoria.nombre}
        nota={`${gastosYNotas(categoria)} · ${formatearPesos(categoria.totalCentavos)}`}
        icono={PieChart}
        tono="violeta"
      >
        <GastosDeLaCategoria categoria={categoria} />
      </Ventana>
    </li>
  );
}

/** Cuánto se fue en cada categoría en el mes, de la que más suma a la que menos. */
export function PorCategoria({ resumen, filtros }: Props) {
  if (resumen.length === 0) {
    return (
      <p className="rounded-[20px] bg-slate-50 px-5 py-10 text-center text-sm text-slate-500">
        Todavía no hay gastos en el mes.
      </p>
    );
  }
  const maximo = resumen[0]!.totalCentavos;
  return (
    <ul aria-label="Categorías del mes" className="-mx-3 space-y-0.5">
      {resumen.map((categoria) => (
        <Categoria
          key={categoria.categoriaId}
          categoria={categoria}
          ancho={anchoDeBarra(categoria.totalCentavos, maximo)}
          activa={filtros.categoriaId === categoria.categoriaId}
        />
      ))}
    </ul>
  );
}
