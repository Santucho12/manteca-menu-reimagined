import { redirect } from 'next/navigation';
import { rutaNueva } from '@/lib/reportes/bloques';
import type { ParametrosDeReporte } from '@/lib/reportes/periodos';

/** Ventas por categoría ahora está en Productos, por categoría (pedido 129): lleva ahí con el mismo período. */
export default async function CategoriasAhoraEnProductos({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  redirect(rutaNueva('categorias', await searchParams));
}
