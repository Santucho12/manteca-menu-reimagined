import { Tags } from 'lucide-react';
import type { Metadata } from 'next';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { localDeQuienPide } from '@/lib/menu/consultas';
import type { DatosDeCategoria } from '@/lib/menu/esquemas';
import { FormularioDeCategoria } from '../FormularioDeCategoria';

export const metadata: Metadata = { title: 'Nueva categoría' };

// Arranca con la Unidad, que casi toda categoría tiene.
const VACIA: DatosDeCategoria = {
  id: '',
  nombre: '',
  subtitulo: '',
  icono: '🥐',
  foto: '',
  precioCompartido: false,
  presentaciones: [
    {
      id: '',
      nombre: 'Unidad',
      compartido: '',
      compartidoOriginal: '',
      medida: 'unidades',
      cantidad: '1',
    },
  ],
};

export default async function NuevaCategoria() {
  const { datos: localId } = await exigirPaginaYLeer('admin', localDeQuienPide);
  return (
    <Escena
      titulo="Nueva categoría"
      subtitulo="Se crea oculta: mostrala desde el menú cuando tenga productos."
      icono={Tags}
      arriba={<Volver href="/admin/menu">Menú</Volver>}
      ayuda="menu"
    >
      <FormularioDeCategoria inicial={VACIA} localId={localId} />
    </Escena>
  );
}
