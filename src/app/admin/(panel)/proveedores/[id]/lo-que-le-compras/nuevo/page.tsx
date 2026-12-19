import { Package, Plus } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { BotonEnlace } from '@/components/bento/Botones';
import { Escena } from '@/components/bento/Escena';
import { Aviso, Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { proveedorPorId } from '@/lib/proveedores/consultas';
import { formasParaUnir } from '@/lib/proveedores/uniones';
import { FormularioDeUniones } from '../FormularioDeUniones';

export const metadata: Metadata = { title: 'Qué le comprás' };

// Sin nada para sumar: todo lo cargado ya se le compra, o falta cargarlo en Materia prima.
const NadaParaSumar = () => (
  <div className="space-y-4">
    <Aviso tono="naranja" icono={Package}>
      Ya le comprás todo lo que está cargado en Materia prima. Para sumarle otra cosa, cargá primero
      el insumo y cómo se compra.
    </Aviso>
    <BotonEnlace href="/admin/materia-prima/nuevo" icono={Plus}>
      Nuevo insumo
    </BotonEnlace>
  </div>
);

export default async function NuevasUniones({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { datos } = await exigirPaginaYLeer('encargado', (c) =>
    Promise.all([proveedorPorId(c, id), formasParaUnir(c, id)]),
  );
  const [proveedor, formas] = datos;
  if (!proveedor) notFound();
  // Desactivado, la base no deja sumarle nada (pedido 124).
  if (!proveedor.activo) redirect(`/admin/proveedores/${proveedor.id}`);
  return (
    <Escena
      titulo={`Qué le comprás a ${proveedor.nombre}`}
      subtitulo="Elegí el insumo en la presentación que te lo vende y, si lo sabés, a cuánto. Podés sumar varios."
      icono={Package}
      arriba={<Volver href={`/admin/proveedores/${proveedor.id}`}>{proveedor.nombre}</Volver>}
      ayuda="proveedores"
    >
      {formas.length === 0 ? (
        <NadaParaSumar />
      ) : (
        <FormularioDeUniones proveedor={proveedor} formas={formas} />
      )}
    </Escena>
  );
}
