import { redirect } from 'next/navigation';
import { rutaNueva } from '@/lib/reportes/bloques';
import type { ParametrosDeReporte } from '@/lib/reportes/periodos';

/** Gastos por período ahora está en Gastos (pedido 129): lleva ahí con el mismo período. */
export default async function GastosPorPeriodoAhoraEnGastos({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  redirect(rutaNueva('gastos-por-periodo', await searchParams));
}
