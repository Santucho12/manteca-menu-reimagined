'use client';

import { BookOpen, Save } from 'lucide-react';
import type { ReactNode } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { Boton, BotonEnlace } from '@/components/bento/Botones';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { Bloque } from '@/components/bento/Grilla';
import type { DatosDeProducto } from '@/lib/menu/esquemas';
import { TEXTOS_DE_ETIQUETA } from '@/lib/menu/publico';
import { formatearPesosEnteros } from '@/lib/plata';
import type { OpcionDeCategoria } from '@/lib/menu/usePreciosSegunCategoria';

type Props = {
  categoria: OpcionDeCategoria | undefined;
  enviando: boolean;
  mensaje: string | null;
  nuevo: boolean;
  /** Lo que frena el guardado: reemplaza a los botones hasta que se responde. */
  pregunta?: ReactNode;
  pie?: ReactNode;
};

// Sin precio propio, el producto toma el de la categoría (si tiene).
const precioParaMostrar = (escrito: string | undefined, compartido: number | null) =>
  escrito?.trim()
    ? `$${escrito.trim()}`
    : compartido === null
      ? 'Sin precio'
      : formatearPesosEnteros(compartido);

/** Cómo se va a ver el producto en la carta, con lo escrito hasta ahora. */
function VistaPrevia({ categoria }: { categoria: OpcionDeCategoria | undefined }) {
  const { control } = useFormContext<DatosDeProducto>();
  const [nombre, descripcion, etiqueta, visible, precios] = useWatch({
    control,
    name: ['nombre', 'descripcion', 'etiqueta', 'visible', 'precios'],
  });
  return (
    <div className="rounded-[22px] bg-slate-50 p-5 text-slate-900 ring-1 ring-slate-200">
      <p className="text-[13px] font-medium text-slate-500">
        {categoria?.nombre ?? 'Sin categoría'}
      </p>
      <p className="mt-1 break-words font-display text-2xl font-bold tracking-tight">
        {nombre?.trim() || 'Nombre del producto'}
      </p>
      {etiqueta ? (
        <span className="mt-2 inline-block rounded-full bg-slate-200 text-slate-700 px-2.5 py-0.5 text-[11px] font-semibold">
          {TEXTOS_DE_ETIQUETA[etiqueta]}
        </span>
      ) : null}
      {descripcion?.trim() ? (
        <p className="mt-2 text-[13px] text-slate-600">{descripcion}</p>
      ) : null}
      <ul className="mt-3 space-y-1 border-t border-slate-200 pt-3 text-[13px]">
        {(categoria?.presentaciones ?? []).map((p, i) =>
          precios?.[i]?.seVende === false ? null : (
            <li key={p.id} className="flex justify-between gap-3">
              <span className="text-slate-600">{p.nombre}</span>
              <span className="font-semibold tabular-nums">
                {precioParaMostrar(precios?.[i]?.monto, categoria?.compartidos[i] ?? null)}
              </span>
            </li>
          ),
        )}
      </ul>
      <p className="mt-3 text-[12px] font-semibold text-slate-500">
        {visible ? 'Se ve en la carta' : 'Oculto: no se ve en la carta'}
      </p>
    </div>
  );
}

/** Al costado: la vista previa, guardar y cancelar, y las preguntas que frenan el guardado. */
export function ResumenDelProducto({ categoria, enviando, mensaje, nuevo, pregunta, pie }: Props) {
  return (
    <Bloque
      ancho="tercio"
      className="md:col-span-6 xl:sticky xl:top-6 xl:col-span-4"
      titulo="En la carta"
      icono={BookOpen}
      tono="apagado"
    >
      <VistaPrevia categoria={categoria} />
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
              disabled={enviando}
            >
              {enviando ? 'Guardando...' : nuevo ? 'Crear producto' : 'Guardar'}
            </Boton>
            <BotonEnlace href="/admin/menu" estilo="cancelar" ancho>
              Cancelar
            </BotonEnlace>
          </>
        )}
      </div>
      {pie}
    </Bloque>
  );
}
