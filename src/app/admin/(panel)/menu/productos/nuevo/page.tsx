import { Cookie } from 'lucide-react';
import type { Metadata } from 'next';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { leerPanel } from '@/lib/menu/consultas';
import type { DatosDeProducto } from '@/lib/menu/esquemas';
import { FormularioDeProducto } from '../FormularioDeProducto';

export const metadata: Metadata = { title: 'Nuevo producto' };

// Nace oculto: se muestra cuando tiene sus precios y está revisado.
const VACIO: DatosDeProducto = {
  id: '',
  categoriaId: '',
  nombre: '',
  descripcion: '',
  etiqueta: '',
  visible: true,
  precios: [],
};

export default async function NuevoProducto() {
  const { datos: menu } = await exigirPaginaYLeer('encargado', leerPanel);
  const opciones = menu.map(({ id, nombre, presentaciones, compartidos }) => ({
    id,
    nombre,
    presentaciones,
    compartidos,
  }));
  return (
    <Escena
      titulo="Nuevo producto"
      subtitulo="Elegí su categoría y cargale los precios."
      icono={Cookie}
      arriba={<Volver href="/admin/menu">Menú</Volver>}
      ayuda="menu"
    >
      <FormularioDeProducto inicial={VACIO} opciones={opciones} />
    </Escena>
  );
}
