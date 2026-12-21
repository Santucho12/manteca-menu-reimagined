import { CookingPot } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { insumosParaReceta } from '@/lib/costos/consultas';
import { fichaDePreparacion } from '@/lib/costos/preparaciones';
import { EstadoDeLaPreparacion } from '../EstadoDeLaPreparacion';
import { FormularioDePreparacion } from '../FormularioDePreparacion';

export const metadata: Metadata = { title: 'Preparación' };

export default async function Preparacion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { datos } = await exigirPaginaYLeer('encargado', (c) =>
    Promise.all([fichaDePreparacion(c, id), insumosParaReceta(c)]),
  );
  const [ficha, activos] = datos;
  if (!ficha) notFound();
  const { inicial, activa, apagados } = ficha;
  // Una preparación no se lleva a sí misma: la base lo frena igual al guardar.
  const insumos = [...activos.filter((i) => i.id !== id), ...apagados];
  return (
    <Escena
      titulo={inicial.nombre}
      subtitulo="Lo que lleva y lo que rinde. Su costo sigue a sus insumos."
      icono={CookingPot}
      arriba={<Volver href="/admin/costos/preparaciones">Preparaciones</Volver>}
      ayuda="costos"
    >
      <div className="space-y-4">
        <FormularioDePreparacion inicial={inicial} insumos={insumos} />
        <EstadoDeLaPreparacion id={id} activa={activa} />
      </div>
    </Escena>
  );
}
