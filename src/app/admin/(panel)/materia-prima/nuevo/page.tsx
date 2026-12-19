import { Package } from 'lucide-react';
import type { Metadata } from 'next';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPagina } from '@/lib/acceso/servidor';
import { FormularioDeInsumo } from '../FormularioDeInsumo';
import { PasosDelAlta } from '../PasosDelAlta';

export const metadata: Metadata = { title: 'Nuevo insumo' };

export default async function NuevoInsumo() {
  await exigirPagina('encargado');
  return (
    <Escena
      titulo="Nuevo insumo"
      subtitulo="Paso 1 de 2: lo que usás en las recetas (harina, manteca, huevos…). Después, cómo se compra."
      icono={Package}
      arriba={<Volver href="/admin/materia-prima">Materia prima</Volver>}
      ayuda="materia-prima"
    >
      <div className="space-y-4">
        <PasosDelAlta actual={1} />
        <FormularioDeInsumo inicial={{ nombre: '', unidad: 'g', observaciones: '' }} />
      </div>
    </Escena>
  );
}
