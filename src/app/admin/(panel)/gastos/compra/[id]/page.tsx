import { redirect } from 'next/navigation';
import { exigirPagina } from '@/lib/acceso/servidor';
import { enlaceDeLaCompra } from '@/lib/compras/destino';

/**
 * La dirección vieja de cada compra (pedido 118), que usan Auditoría y los enlaces guardados:
 * lleva a su ficha en Compras (pedido 199).
 */
export default async function IrALaCompra({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await exigirPagina('encargado');
  redirect(enlaceDeLaCompra(id));
}
