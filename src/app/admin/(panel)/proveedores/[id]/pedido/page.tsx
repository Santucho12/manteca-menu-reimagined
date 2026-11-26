import { ClipboardList } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { formasParaComprar } from '@/lib/compras/formas';
import { proveedoresParaElegir } from '@/lib/materia-prima/consultas';
import { proveedorPorId } from '@/lib/proveedores/consultas';
import { FormularioDePedido } from '../../../gastos/mercaderia/OtrosFormularios';

export const metadata: Metadata = { title: 'Armar pedido' };

/** Lo que se le pide a este proveedor; queda en su ficha hasta recibirlo (pedido 118). */
export default async function ArmarPedido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([proveedorPorId(c, id), proveedoresParaElegir(c, null), formasParaComprar(c)]),
  );
  const [proveedor, proveedores, formas] = datos;
  if (!proveedor) notFound();
  const opciones = [
    { valor: '', texto: 'Elegí el proveedor' },
    ...proveedores.map((p) => ({ valor: p.id, texto: p.nombre })),
  ];
  return (
    <Escena
      titulo="Armar pedido"
      subtitulo={`Lo que le pedís a ${proveedor.nombre}. Al guardarlo lo podés mandar por WhatsApp.`}
      icono={ClipboardList}
      arriba={<Volver href={`/admin/proveedores/${proveedor.id}`}>{proveedor.nombre}</Volver>}
      ayuda="proveedores"
    >
      <FormularioDePedido proveedores={opciones} formas={formas} proveedorId={proveedor.id} />
    </Escena>
  );
}
