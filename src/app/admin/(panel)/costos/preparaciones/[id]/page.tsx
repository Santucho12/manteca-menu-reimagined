import { CookingPot } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { insumosParaReceta } from '@/lib/costos/consultas';
import { preparacionParaEditar } from '@/lib/costos/preparaciones';
import { FormularioDePreparacion } from '../FormularioDePreparacion';

export const metadata: Metadata = { title: 'Preparación' };

export default async function Preparacion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { datos } = await exigirPaginaYLeer('encargado', (c) =>
    Promise.all([preparacionParaEditar(c, id), insumosParaReceta(c)]),
  );
  const [inicial, insumos] = datos;
  if (!inicial) notFound();
  return (
    <Escena
      titulo={inicial.nombre}
      subtitulo="Lo que lleva y lo que rinde. Su costo sigue a sus insumos."
      icono={CookingPot}
      arriba={<Volver href="/admin/costos/preparaciones">Preparaciones</Volver>}
      ayuda="costos"
    >
      {/* Una preparación no se lleva a sí misma: la base lo frena igual al guardar. */}
      <FormularioDePreparacion inicial={inicial} insumos={insumos.filter((i) => i.id !== id)} />
    </Escena>
  );
}
