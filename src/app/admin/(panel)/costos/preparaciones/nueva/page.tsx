import { CookingPot } from 'lucide-react';
import type { Metadata } from 'next';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { insumosParaReceta } from '@/lib/costos/consultas';
import { FormularioDePreparacion } from '../FormularioDePreparacion';

export const metadata: Metadata = { title: 'Nueva preparación' };

export default async function NuevaPreparacion() {
  const { datos: insumos } = await exigirPaginaYLeer('encargado', insumosParaReceta);
  return (
    <Escena
      titulo="Nueva preparación"
      subtitulo="Lo que lleva y lo que rinde. Después se suma a la receta de un producto."
      icono={CookingPot}
      arriba={<Volver href="/admin/costos/preparaciones">Preparaciones</Volver>}
      ayuda="costos"
    >
      <FormularioDePreparacion
        inicial={{ id: '', nombre: '', unidad: 'g', rinde: '', renglones: [] }}
        insumos={insumos}
      />
    </Escena>
  );
}
