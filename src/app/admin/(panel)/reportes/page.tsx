import {
  Banknote,
  BarChart3,
  ChevronRight,
  CreditCard,
  PieChart,
  Receipt,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Escena } from '@/components/bento/Escena';
import { IconoDeBloque } from '@/components/bento/Grilla';
import { FLOTA, type Tono } from '@/components/bento/tonos';
import { exigirPagina } from '@/lib/acceso/servidor';
import { REPORTES } from '@/lib/reportes/lista';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Reportes' };

// Cada reporte con su ícono y el color de lo que muestra: ventas en verde, gastos en rojo.
const DE_CADA: Record<string, { icono: LucideIcon; tono: Tono }> = {
  '/admin/reportes/ventas': { icono: TrendingUp, tono: 'bien' },
  '/admin/reportes/cobros': { icono: CreditCard, tono: 'violeta' },
  '/admin/reportes/productos': { icono: BarChart3, tono: 'bien' },
  '/admin/reportes/gastos': { icono: PieChart, tono: 'mal' },
  '/admin/reportes/caja': { icono: Banknote, tono: 'naranja' },
  '/admin/reportes/resultado': { icono: Receipt, tono: 'azul' },
};

export default async function Reportes() {
  await exigirPagina('admin');
  return (
    <Escena
      titulo="Reportes"
      subtitulo="Para entender cómo se vende, en qué se fue la plata, dónde no cierra la caja y cómo terminó el período."
      icono={BarChart3}
      ayuda="reportes"
    >
      {/* Tres filas de dos (Santiago, 2026-11-28, pedido 162), apenas más bajas que el alto de la
          pantalla (2026-11-29). */}
      <div className="grid gap-5 md:grid-cols-2">
        {REPORTES.map((r) => {
          const { icono, tono } = DE_CADA[r.ruta] ?? { icono: BarChart3, tono: 'apagado' as Tono };
          return (
            <Link
              key={r.ruta}
              href={r.ruta}
              className={cn(
                'group flex min-h-[160px] min-w-0 flex-col justify-between gap-5 rounded-[28px] bg-white p-6 transition-all hover:-translate-y-0.5 xl:min-h-[calc((100dvh-20rem)/3)] xl:p-7',
                FLOTA,
              )}
            >
              <div className="flex items-center justify-between">
                <IconoDeBloque icono={icono} tono={tono} />
                <ChevronRight
                  size={20}
                  aria-hidden="true"
                  className="text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500"
                />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                  {r.titulo}
                </h2>
                <p className="mt-1.5 max-w-md text-[14px] text-slate-500">{r.pregunta}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </Escena>
  );
}
