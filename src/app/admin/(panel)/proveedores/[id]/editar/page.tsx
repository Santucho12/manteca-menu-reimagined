import { Truck } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Grilla } from '@/components/bento/Grilla';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { ultimosPrecios } from '@/lib/compras/formas';
import { proveedorPorId } from '@/lib/proveedores/consultas';
import { datosParaEditar } from '@/lib/proveedores/esquemas';
import { loQueLeCompras } from '@/lib/proveedores/uniones';
import { FormularioDeProveedor } from '../../FormularioDeProveedor';
import { LoQueLeCompras } from '../LoQueLeCompras';

export const metadata: Metadata = { title: 'Editar proveedor' };

// Editar muestra también lo que se le compra, para cambiarlo o sumar más (Santiago, 2026-11-24).
export default async function EditarProveedor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { datos } = await exigirPaginaYLeer('encargado', (c) =>
    Promise.all([proveedorPorId(c, id), loQueLeCompras(c, id), ultimosPrecios(c)]),
  );
  const [proveedor, uniones, precios] = datos;
  if (!proveedor) notFound();
  return (
    <Escena
      titulo={`Editar ${proveedor.nombre}`}
      subtitulo="Sus datos de contacto y lo que le comprás."
      icono={Truck}
      arriba={<Volver href={`/admin/proveedores/${proveedor.id}`}>{proveedor.nombre}</Volver>}
      ayuda="proveedores"
    >
      <div className="space-y-4">
        <FormularioDeProveedor inicial={datosParaEditar(proveedor)} id={proveedor.id} />
        <Grilla>
          <div className="md:col-span-6 xl:col-span-8">
            <LoQueLeCompras
              proveedorId={proveedor.id}
              uniones={uniones}
              precios={precios}
              puedeSumar={proveedor.activo}
            />
          </div>
        </Grilla>
      </div>
    </Escena>
  );
}
