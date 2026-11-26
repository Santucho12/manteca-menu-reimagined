import { ClipboardList } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { pedidosDelProveedor } from '@/lib/compras/detalle';
import { formasParaComprar } from '@/lib/compras/formas';
import { proveedorPorId } from '@/lib/proveedores/consultas';
import { FormularioDePedido } from '../../../gastos/mercaderia/FormularioDePedido';

export const metadata: Metadata = { title: 'Armar pedido' };

type Parametros = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cambiar?: string }>;
};

/** Lo que se le pide a este proveedor; con ?cambiar= se cambia un pedido (pedidos 118 y 124). */
export default async function ArmarPedido({ params, searchParams }: Parametros) {
  const { id } = await params;
  const { cambiar: cambiarId } = await searchParams;
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([proveedorPorId(c, id), formasParaComprar(c), pedidosDelProveedor(c, id)]),
  );
  const [proveedor, formas, pedidos] = datos;
  if (!proveedor) notFound();
  const ficha = `/admin/proveedores/${proveedor.id}`;
  const cambiar = pedidos.find((p) => p.id === cambiarId) ?? null;
  // Desactivado no se le puede pedir; un pedido que ya no está pendiente no se cambia.
  if (!proveedor.activo || (cambiarId && !cambiar)) redirect(ficha);
  return (
    <Escena
      titulo={cambiar ? 'Cambiar pedido' : 'Armar pedido'}
      subtitulo={
        cambiar
          ? 'El pedido anterior queda anulado y se guarda este. Si ya lo mandaste, mandalo de nuevo.'
          : `Lo que le pedís a ${proveedor.nombre}. Al guardarlo lo podés mandar por WhatsApp.`
      }
      icono={ClipboardList}
      arriba={<Volver href={ficha}>{proveedor.nombre}</Volver>}
      ayuda="proveedores"
    >
      <FormularioDePedido
        proveedores={[{ valor: proveedor.id, texto: proveedor.nombre }]}
        formas={formas}
        proveedorId={proveedor.id}
        cambiar={cambiar}
      />
    </Escena>
  );
}
