import { redirect } from 'next/navigation';
import { rutaNueva } from '@/lib/reportes/bloques';
import type { ParametrosDeReporte } from '@/lib/reportes/periodos';

/** Ventas por tipo de venta ahora está en Cobros (pedido 129): lleva ahí con el mismo período. */
export default async function TiposAhoraEnCobros({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  redirect(rutaNueva('tipos', await searchParams));
}
