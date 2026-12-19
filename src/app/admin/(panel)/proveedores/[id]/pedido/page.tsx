import { redirect } from 'next/navigation';
import { exigirPagina } from '@/lib/acceso/servidor';

/** Armar un pedido es cargar una compra, en Compras (pedido 199), con este proveedor elegido. */
export default async function ArmarPedido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await exigirPagina('encargado');
  redirect(`/admin/compras/nueva?proveedor=${encodeURIComponent(id)}`);
}
