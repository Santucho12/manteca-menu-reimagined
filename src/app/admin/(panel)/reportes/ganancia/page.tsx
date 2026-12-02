import { redirect } from 'next/navigation';
import { rutaNueva } from '@/lib/reportes/bloques';
import type { ParametrosDeReporte } from '@/lib/reportes/periodos';

/** Ganancia por producto ahora está en Productos (pedido 129): lleva ahí con el mismo período. */
export default async function GananciaAhoraEnProductos({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  redirect(rutaNueva('ganancia', await searchParams));
}
