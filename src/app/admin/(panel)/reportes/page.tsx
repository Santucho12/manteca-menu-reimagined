import {
  Banknote,
  BarChart3,
  CalendarDays,
  ChevronRight,
  Coins,
  Layers,
  PieChart,
  Receipt,
  Store,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Escena } from '@/components/bento/Escena';
import { Grilla, IconoDeBloque } from '@/components/bento/Grilla';
import { FLOTA, type Tono } from '@/components/bento/tonos';
import { exigirPagina } from '@/lib/acceso/servidor';
import { REPORTES } from '@/lib/reportes/lista';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Reportes' };

// Cada reporte con su ícono y el color de lo que muestra: ventas en verde, gastos en rojo.
const DE_CADA: Record<string, { icono: LucideIcon; tono: Tono }> = {
  '/admin/reportes/ventas': { icono: TrendingUp, tono: 'bien' },
  '/admin/reportes/productos': { icono: BarChart3, tono: 'bien' },
  '/admin/reportes/ganancia': { icono: Coins, tono: 'bien' },
  '/admin/reportes/categorias': { icono: Layers, tono: 'violeta' },
  '/admin/reportes/tipos': { icono: Store, tono: 'naranja' },
  '/admin/reportes/gastos': { icono: PieChart, tono: 'mal' },
  '/admin/reportes/gastos-por-periodo': { icono: CalendarDays, tono: 'mal' },
  '/admin/reportes/caja': { icono: Banknote, tono: 'azul' },
  '/admin/reportes/resultado': { icono: Receipt, tono: 'azul' },
};

export default async function Reportes() {
  await exigirPagina('admin');
  return (
    <Escena
      titulo="Reportes"
      subtitulo="Para entender por qué un mes fue mejor o peor, en qué se fue la plata y dónde no cierra la caja."
      icono={BarChart3}
      ayuda="reportes"
    >
      <Grilla>
        {REPORTES.map((r) => {
          const { icono, tono } = DE_CADA[r.ruta] ?? { icono: BarChart3, tono: 'apagado' as Tono };
          return (
            <Link
              key={r.ruta}
              href={r.ruta}
              className={cn(
                'group flex min-w-0 flex-col gap-4 rounded-[28px] bg-white p-6 transition-all hover:-translate-y-0.5 md:col-span-3 xl:col-span-4',
                FLOTA,
              )}
            >
              <div className="flex items-center justify-between">
                <IconoDeBloque icono={icono} tono={tono} />
                <ChevronRight
                  size={18}
                  aria-hidden="true"
                  className="text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500"
                />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold tracking-tight text-slate-900">
                  {r.titulo}
                </h2>
                <p className="mt-1 text-[13px] text-slate-500">{r.pregunta}</p>
              </div>
            </Link>
          );
        })}
      </Grilla>
    </Escena>
  );
}
