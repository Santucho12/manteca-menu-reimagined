import { ClipboardList } from 'lucide-react';
import type { Metadata } from 'next';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { formasParaComprar } from '@/lib/compras/formas';
import { proveedoresParaElegir } from '@/lib/materia-prima/consultas';
import { FormularioDePedido } from '../OtrosFormularios';

export const metadata: Metadata = { title: 'Armar pedido' };

export default async function ArmarPedido() {
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([proveedoresParaElegir(c, null), formasParaComprar(c)]),
  );
  const [proveedores, formas] = datos;
  const opciones = [
    { valor: '', texto: 'Elegí el proveedor' },
    ...proveedores.map((p) => ({ valor: p.id, texto: p.nombre })),
  ];
  return (
    <Escena
      titulo="Armar pedido"
      subtitulo="Lo que le pedís al proveedor. Al guardarlo lo podés mandar por WhatsApp."
      icono={ClipboardList}
      arriba={<Volver href="/admin/compras">Compras</Volver>}
      ayuda="compras"
    >
      <FormularioDePedido proveedores={opciones} formas={formas} />
    </Escena>
  );
}
