import type { Metadata } from 'next';
import { BookOpen, ClipboardList, Package, Pencil, ShoppingCart, Tag } from 'lucide-react';
import { notFound } from 'next/navigation';
import { esId } from '@/lib/panel/esId';
import { BotonEnlace } from '@/components/bento/Botones';
import { Cifra } from '@/components/bento/Cifra';
import { Escena } from '@/components/bento/Escena';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Chip, Dato, Datos, Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { altaDe } from '@/lib/auditoria/consultas';
import { ultimosPrecios } from '@/lib/compras/formas';
import { comprasDelInsumo } from '@/lib/compras/delInsumo';
import { insumoPorId, type Insumo } from '@/lib/materia-prima/consultas';
import { costoParaMostrar, textoDelOrigen } from '@/lib/materia-prima/costo';
import { textoDeUnidad } from '@/lib/materia-prima/pantalla';
import { renglonesDeReceta, usosDelInsumo } from '@/lib/materia-prima/usos';
import type { Cliente } from '@/lib/supabase/cliente';
import { EstadoDelInsumo } from '../Estados';
import { ComprasDelInsumo, FormasDelInsumo, RecetasDelInsumo } from './PartesDelInsumo';

export const metadata: Metadata = { title: 'Insumo' };

// Todo en una tanda: cada viaje a la base suma tiempo.
async function leer(cliente: Cliente, id: string) {
  const [insumo, precios, compras, renglones, alta] = await Promise.all([
    insumoPorId(cliente, id),
    ultimosPrecios(cliente),
    comprasDelInsumo(cliente, id),
    renglonesDeReceta(cliente, [id]),
    altaDe(cliente, 'insumos', id),
  ]);
  return { insumo, precios, compras, usos: usosDelInsumo(renglones), alta };
}

type Alta = { persona: string; fecha: string } | null;
const NADA = <span className="font-normal text-slate-300">—</span>;

function DatosDelInsumo({ insumo, alta }: { insumo: Insumo; alta: Alta }) {
  return (
    <Bloque ancho="tercio" titulo="Datos" icono={ClipboardList} tono="apagado">
      <Datos>
        <Dato titulo="En qué se mide">{textoDeUnidad(insumo.unidad_de_uso)}</Dato>
        <Dato titulo="Estado">
          {insumo.activo ? <Chip tono="bien">Activo</Chip> : <Chip>Desactivado</Chip>}
        </Dato>
        <Dato titulo="Observaciones">
          <span className="whitespace-pre-line">{insumo.observaciones ?? NADA}</span>
        </Dato>
      </Datos>
      <div className="mt-5 space-y-2">
        <EstadoDelInsumo id={insumo.id} activo={insumo.activo} />
        {alta ? (
          <p className="text-center text-xs text-slate-400">
            Cargado por {alta.persona} el {alta.fecha}
          </p>
        ) : null}
      </div>
    </Bloque>
  );
}

// Las formas de compra se suman desde su bloque o desde Editar (Santiago, 2026-11-24).
const Acciones = ({ id }: { id: string }) => (
  <BotonEnlace href={`/admin/materia-prima/${id}/editar`} icono={Pencil}>
    Editar
  </BotonEnlace>
);

export default async function FichaDelInsumo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!esId(id)) notFound();
  const { datos } = await exigirPaginaYLeer('encargado', (c) => leer(c, id));
  const { insumo, precios, compras, usos, alta } = datos;
  if (!insumo) notFound();
  const costo = costoParaMostrar(insumo.costo_por_unidad, insumo.unidad_de_uso);
  return (
    <Escena
      titulo={insumo.nombre}
      subtitulo="Lo que cuesta hoy, cómo se compra y en qué recetas está."
      icono={Package}
      arriba={<Volver href="/admin/materia-prima">Materia prima</Volver>}
      acciones={<Acciones id={insumo.id} />}
      ayuda="materia-prima"
    >
      <Grilla>
        <Cifra
          grande
          ancho="mitad"
          etiqueta="Costo hoy"
          valor={costo ?? 'Sin precio'}
          nota={textoDelOrigen(insumo.origen, insumo.fecha_origen)}
          icono={Tag}
          tono={costo ? 'bien' : 'mal'}
        />
        <Cifra
          etiqueta="Formas de compra"
          valor={String(insumo.formas.filter((f) => f.activo).length)}
          nota="Activas"
          icono={ShoppingCart}
          tono="naranja"
        />
        <Cifra
          etiqueta="En recetas"
          valor={String(usos.length)}
          nota="Productos que lo usan"
          icono={BookOpen}
          tono="violeta"
        />
        <div className="bloque-lleno space-y-4 md:col-span-6 xl:col-span-8">
          <FormasDelInsumo insumo={insumo} precios={precios} />
          <ComprasDelInsumo compras={compras} />
          <RecetasDelInsumo usos={usos} />
        </div>
        <DatosDelInsumo insumo={insumo} alta={alta} />
      </Grilla>
    </Escena>
  );
}
