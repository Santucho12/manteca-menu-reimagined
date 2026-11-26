import { notFound, redirect } from 'next/navigation';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { destinoDeLaCompra } from '@/lib/compras/destino';
import { compraParaIr } from '@/lib/compras/detalle';

/**
 * La dirección de cada compra (pedido 118): sin la sección Compras, lleva a donde se la ve, su
 * gasto o la ficha del proveedor si es un pedido. La usan Auditoría y las fichas.
 */
export default async function IrALaCompra({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { datos: compra } = await exigirPaginaYLeer('admin', (c) => compraParaIr(c, id));
  if (!compra) notFound();
  redirect(destinoDeLaCompra(compra));
}
