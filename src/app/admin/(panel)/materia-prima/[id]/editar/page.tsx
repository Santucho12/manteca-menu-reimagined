import { Package } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Grilla } from '@/components/bento/Grilla';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { ultimosPrecios } from '@/lib/compras/formas';
import { insumoPorId } from '@/lib/materia-prima/consultas';
import { FormularioDeInsumo } from '../../FormularioDeInsumo';
import { FormasDelInsumo } from '../PartesDelInsumo';

export const metadata: Metadata = { title: 'Editar insumo' };

// Editar muestra también sus formas de compra, para cambiarlas o sumar más (Santiago, 2026-11-24).
export default async function EditarInsumo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { datos } = await exigirPaginaYLeer('encargado', (c) =>
    Promise.all([insumoPorId(c, id), ultimosPrecios(c)]),
  );
  const [insumo, precios] = datos;
  if (!insumo) notFound();
  const inicial = {
    nombre: insumo.nombre,
    unidad: insumo.unidad_de_uso,
    observaciones: insumo.observaciones ?? '',
  };
  return (
    <Escena
      titulo={`Editar ${insumo.nombre}`}
      subtitulo="Su nombre, en qué se mide, las observaciones y cómo se compra."
      icono={Package}
      arriba={<Volver href={`/admin/materia-prima/${insumo.id}`}>{insumo.nombre}</Volver>}
      ayuda="materia-prima"
    >
      <div className="space-y-4">
        <FormularioDeInsumo inicial={inicial} id={insumo.id} />
        <Grilla>
          <div className="md:col-span-6 xl:col-span-8">
            <FormasDelInsumo insumo={insumo} precios={precios} desde="editar" />
          </div>
        </Grilla>
      </div>
    </Escena>
  );
}
