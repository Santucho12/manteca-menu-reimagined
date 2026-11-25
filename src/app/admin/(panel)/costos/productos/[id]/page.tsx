import { BookOpen, Calculator, Layers } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Ficha, Fila, Filas } from '@/components/bento/Filas';
import { Bloque } from '@/components/bento/Grilla';
import { Chip, Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import {
  insumosParaReceta,
  recetaDelProducto,
  type PresentacionConCosto,
  type RecetaDelProducto,
} from '@/lib/costos/consultas';
import { datosDeLaReceta, insumosDeLaReceta } from '@/lib/costos/formulario';
import { ayudaDelRinde, rindeEnGramos } from '@/lib/costos/medida';
import { formatearPesos } from '@/lib/plata';
import { Deja } from '../../TablaDeCostos';
import { BotonDeLaRecetaDelProducto } from './BotonDeLaRecetaDelProducto';
import { FormularioDeReceta } from './FormularioDeReceta';

export const metadata: Metadata = { title: 'Receta' };

type Parametros = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ presentacion?: string }>;
};

/** Al costado: lo que cuesta y deja hoy cada presentación (cambia al guardar la receta). */
function LoQueDeja({ presentaciones }: { presentaciones: PresentacionConCosto[] }) {
  return (
    <ul className="space-y-2">
      {presentaciones.map((p) => (
        <li
          key={p.presentacionId}
          className="space-y-1.5 rounded-[18px] bg-slate-50 p-3.5 ring-1 ring-slate-200"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900">{p.nombre}</span>
            <Deja fila={p} />
          </div>
          <p className="text-[12px] tabular-nums text-slate-500">
            {p.costo === null
              ? 'Sin costo todavía'
              : `Cuesta ${formatearPesos(p.costo)} · se vende a ${p.precio === null ? '—' : formatearPesos(p.precio)}`}
            {p.sugerido !== null ? ` · sugerido ${formatearPesos(p.sugerido)}` : ''}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** Qué receta usa cada presentación: la del producto o una propia, y cómo cambiar de una a otra. */
function PorPresentacion({ receta, elegida }: { receta: RecetaDelProducto; elegida: string }) {
  const base = `/admin/costos/productos/${receta.producto.productoId}`;
  return (
    <Bloque
      lleno
      titulo="Por presentación"
      nota="Una presentación puede tener su propia receta."
      icono={Layers}
      tono="naranja"
    >
      <Filas etiqueta="Recetas por presentación">
        <Fila
          href={elegida === '' ? undefined : base}
          ficha={<Ficha icono={BookOpen} tono="violeta" />}
          titulo="Receta del producto"
          detalle="La usan las presentaciones sin receta propia."
          chips={elegida === '' ? <Chip tono="violeta">Editando</Chip> : undefined}
        />
        {receta.presentaciones.map((p) => (
          <Fila
            key={p.id}
            href={elegida === p.id ? undefined : `${base}?presentacion=${p.id}`}
            ficha={<Ficha icono={Layers} tono={p.propia ? 'naranja' : 'apagado'} />}
            titulo={p.nombre}
            detalle={
              p.propia
                ? 'Tiene su propia receta. Tocá para editarla.'
                : 'Usa la del producto. Tocá para darle una propia.'
            }
            chips={elegida === p.id ? <Chip tono="naranja">Editando</Chip> : undefined}
            acciones={
              p.propia ? (
                <BotonDeLaRecetaDelProducto
                  productoId={receta.producto.productoId}
                  presentacionId={p.id}
                />
              ) : undefined
            }
          />
        ))}
      </Filas>
    </Bloque>
  );
}

export default async function RecetaDelProductoPagina({ params, searchParams }: Parametros) {
  const { id } = await params;
  const { presentacion = '' } = await searchParams;
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([recetaDelProducto(c, id), insumosParaReceta(c)]),
  );
  const [receta, insumos] = datos;
  if (!receta) notFound();
  const inicial = datosDeLaReceta(receta, presentacion);
  const opciones = insumosDeLaReceta(insumos, receta);
  const elegida = receta.presentaciones.find((p) => p.id === inicial.presentacionId);
  return (
    <Escena
      titulo={receta.producto.producto}
      subtitulo={`${receta.producto.categoria} · su receta y lo que le cuesta`}
      icono={Calculator}
      arriba={<Volver href="/admin/costos">Costos</Volver>}
      ayuda="costos"
    >
      <div className="space-y-4">
        <FormularioDeReceta
          key={presentacion}
          inicial={inicial}
          insumos={opciones.insumos}
          desactivados={opciones.desactivados}
          cual={elegida ? `Receta propia de ${elegida.nombre}` : 'Receta del producto'}
          ayudaDelRinde={ayudaDelRinde(!elegida && rindeEnGramos(receta.producto.presentaciones))}
          vista={<LoQueDeja presentaciones={receta.producto.presentaciones} />}
        />
        <PorPresentacion receta={receta} elegida={inicial.presentacionId} />
      </div>
    </Escena>
  );
}
