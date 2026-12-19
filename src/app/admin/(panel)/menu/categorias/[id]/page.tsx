import { Tags } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { leerPanel, localDeQuienPide } from '@/lib/menu/consultas';
import { categoriaParaEditar } from '@/lib/menu/panel';
import { FormularioDeCategoria } from '../FormularioDeCategoria';

export const metadata: Metadata = { title: 'Editar categoría' };

export default async function EditarCategoria({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { datos } = await exigirPaginaYLeer('encargado', (cliente) =>
    Promise.all([leerPanel(cliente), localDeQuienPide(cliente)]),
  );
  const [menu, localId] = datos;
  const inicial = categoriaParaEditar(menu, id);
  if (!inicial) notFound();
  return (
    <Escena
      titulo={inicial.nombre}
      subtitulo="Cambiá sus datos y cómo se vende."
      icono={Tags}
      arriba={<Volver href="/admin/menu">Menú</Volver>}
      ayuda="menu"
    >
      <FormularioDeCategoria inicial={inicial} localId={localId} />
    </Escena>
  );
}
