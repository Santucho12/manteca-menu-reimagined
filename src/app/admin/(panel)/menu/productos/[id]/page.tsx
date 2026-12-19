import { Cookie } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { altaDe } from '@/lib/auditoria/consultas';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { leerPanel } from '@/lib/menu/consultas';
import { productoParaEditar } from '@/lib/menu/panel';
import { FormularioDeProducto } from '../FormularioDeProducto';

export const metadata: Metadata = { title: 'Editar producto' };

export default async function EditarProducto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { datos } = await exigirPaginaYLeer('encargado', (cliente) =>
    Promise.all([leerPanel(cliente), altaDe(cliente, 'productos', id)]),
  );
  const [menu, alta] = datos;
  const inicial = productoParaEditar(menu, id);
  if (!inicial) notFound();
  const opciones = menu.map(({ id, nombre, presentaciones, compartidos }) => ({
    id,
    nombre,
    presentaciones,
    compartidos,
  }));
  const pie = alta ? (
    <p className="mt-4 text-center text-xs text-slate-400">
      Cargado por {alta.persona} el {alta.fecha}
    </p>
  ) : null;
  return (
    <Escena
      titulo={inicial.nombre}
      subtitulo="Cambiá sus datos y sus precios."
      icono={Cookie}
      arriba={<Volver href="/admin/menu">Menú</Volver>}
      ayuda="menu"
    >
      <FormularioDeProducto inicial={inicial} opciones={opciones} pie={pie} />
    </Escena>
  );
}
