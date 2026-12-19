import { ArrowRight, Lightbulb, ShoppingCart } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BotonEnlace } from '@/components/bento/Botones';
import { Escena } from '@/components/bento/Escena';
import { Aviso, Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { esElSegundoPaso, vueltaDeLasFormas } from '@/lib/materia-prima/alta';
import { insumoPorId } from '@/lib/materia-prima/consultas';
import { FormularioDeFormas } from '../../../FormularioDeFormas';
import { PasosDelAlta } from '../../../PasosDelAlta';

export const metadata: Metadata = { title: 'Nueva forma de compra' };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ paso?: string | string[]; desde?: string | string[] }>;
};

// Recién cargado el insumo: se recomienda sumarle ya cómo se compra, y se puede saltar.
const Recomendacion = ({ nombre }: { nombre: string }) => (
  <Aviso tono="naranja" icono={Lightbulb}>
    {nombre} ya está cargado. Te recomendamos sumarle ahora en qué presentaciones llega: sin eso no
    se lo podés unir a ningún proveedor ni cargarlo en una compra, y las recetas que lo usen no
    tienen su costo. Si no lo sabés todavía, tocá Saltar por ahora y lo agregás desde su ficha.
  </Aviso>
);

export default async function NuevaForma({ params, searchParams }: Props) {
  const [{ id }, { paso, desde }] = await Promise.all([params, searchParams]);
  const { datos: insumo } = await exigirPaginaYLeer('encargado', (c) => insumoPorId(c, id));
  if (!insumo) notFound();
  const alta = esElSegundoPaso(paso);
  const ficha = `/admin/materia-prima/${insumo.id}`;
  const volver = vueltaDeLasFormas(insumo.id, desde);
  return (
    <Escena
      titulo={`Cómo se compra ${insumo.nombre}`}
      subtitulo={
        alta
          ? 'Paso 2 de 2: en qué presentaciones llega. Podés cargar varias.'
          : 'En qué presentaciones llega. Podés cargar varias.'
      }
      icono={ShoppingCart}
      arriba={<Volver href={volver}>{insumo.nombre}</Volver>}
      acciones={
        alta ? (
          <BotonEnlace href={ficha} icono={ArrowRight}>
            Saltar por ahora
          </BotonEnlace>
        ) : undefined
      }
      ayuda="materia-prima"
    >
      <div className="space-y-4">
        {alta ? <PasosDelAlta actual={2} /> : null}
        {alta ? <Recomendacion nombre={insumo.nombre} /> : null}
        <FormularioDeFormas
          insumo={{ id: insumo.id, nombre: insumo.nombre, unidad: insumo.unidad_de_uso }}
          existentes={insumo.formas.map((f) => f.como_se_compra)}
          volver={volver}
        />
      </div>
    </Escena>
  );
}
