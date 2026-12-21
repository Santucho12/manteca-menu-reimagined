'use client';

import { BookOpen, Save } from 'lucide-react';
import type { ReactNode } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { Boton, BotonEnlace } from '@/components/bento/Botones';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { Bloque } from '@/components/bento/Grilla';
import type { DatosDeCategoria } from '@/lib/menu/esquemas';

/** Cómo se va a ver la categoría en la carta, con lo escrito hasta ahora. */
function VistaPrevia() {
  const { control } = useFormContext<DatosDeCategoria>();
  const [nombre, subtitulo, icono, conPrecio, formas] = useWatch({
    control,
    name: ['nombre', 'subtitulo', 'icono', 'precioCompartido', 'presentaciones'],
  });
  return (
    <div className="rounded-[22px] bg-slate-50 p-5 text-slate-900 ring-1 ring-slate-200">
      <span aria-hidden="true" className="text-4xl">
        {icono}
      </span>
      <p className="mt-2 break-words font-display text-2xl font-bold tracking-tight">
        {nombre?.trim() || 'Nombre de la categoría'}
      </p>
      {subtitulo?.trim() ? <p className="text-[13px] text-slate-500">{subtitulo}</p> : null}
      <ul className="mt-3 space-y-1 border-t border-slate-200 pt-3 text-[13px]">
        {(formas ?? []).map((f, i) => (
          <li key={i} className="flex justify-between gap-3">
            <span className="text-slate-600">{f.nombre?.trim() || `Forma ${i + 1}`}</span>
            <span className="font-semibold tabular-nums">
              {conPrecio ? (f.compartido ? `$${f.compartido}` : '—') : 'precio de cada producto'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Props = {
  enviando: boolean;
  subiendo: boolean;
  mensaje: string | null;
  nuevo: boolean;
  pregunta?: ReactNode;
};

/** Al costado: la vista previa, guardar y cancelar, y la pregunta si quedan productos sin precio. */
export function ResumenDeLaCategoria({ enviando, subiendo, mensaje, nuevo, pregunta }: Props) {
  const guardar = nuevo ? 'Crear categoría' : 'Guardar';
  return (
    <Bloque
      ancho="tercio"
      className="md:col-span-6 xl:sticky xl:top-6 xl:col-span-4"
      titulo="En la carta"
      nota={nuevo ? 'Aparece en la carta apenas tenga un producto con precio.' : undefined}
      icono={BookOpen}
      tono="apagado"
    >
      <VistaPrevia />
      <div className="mt-5 space-y-2.5">
        <ErrorDeEnvio mensaje={mensaje} />
        {pregunta ?? (
          <>
            <Boton
              type="submit"
              estilo="principal"
              tamano="grande"
              ancho
              icono={Save}
              disabled={enviando || subiendo}
            >
              {enviando ? 'Guardando...' : subiendo ? 'Subiendo la foto...' : guardar}
            </Boton>
            <BotonEnlace href="/admin/menu" estilo="cancelar" ancho>
              Cancelar
            </BotonEnlace>
          </>
        )}
      </div>
    </Bloque>
  );
}
