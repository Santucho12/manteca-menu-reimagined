import { Truck } from 'lucide-react';
import type { Metadata } from 'next';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import type { DatosDeProveedor } from '@/lib/proveedores/esquemas';
import { formasParaUnir } from '@/lib/proveedores/uniones';
import { FormularioDeProveedor } from '../FormularioDeProveedor';

export const metadata: Metadata = { title: 'Nuevo proveedor' };

const VACIO: DatosDeProveedor = {
  nombre: '',
  telefono: '',
  ubicacion: '',
  observaciones: '',
};

export default async function NuevoProveedor() {
  const { datos: formas } = await exigirPaginaYLeer('encargado', (c) => formasParaUnir(c));
  return (
    <Escena
      titulo="Nuevo proveedor"
      subtitulo="A quién le comprás, cómo contactarlo y qué le comprás."
      icono={Truck}
      arriba={<Volver href="/admin/proveedores">Proveedores</Volver>}
      ayuda="proveedores"
    >
      <FormularioDeProveedor inicial={VACIO} formas={formas} />
    </Escena>
  );
}
