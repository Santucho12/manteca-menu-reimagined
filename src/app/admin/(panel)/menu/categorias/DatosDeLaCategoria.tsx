'use client';

import { ImageUp, Tags } from 'lucide-react';
import Image from 'next/image';
import { useFormContext, useWatch } from 'react-hook-form';
import { Entrada, ErrorDeEnvio } from '@/components/bento/Campos';
import { Bloque } from '@/components/bento/Grilla';
import { leerEntornoPublico } from '@/lib/entorno/publico';
import { conValorInicial } from '@/lib/formularios/valorInicial';
import type { DatosDeCategoria } from '@/lib/menu/esquemas';
import { urlDeFoto } from '@/lib/menu/fotos';
import { ICONOS } from '@/lib/menu/iconos';
import type { SubidaDeFoto } from '@/lib/menu/useSubidaDeFoto';

/** El ícono de la categoría en la carta: se elige tocando uno. */
function ElegirIcono() {
  const { register } = useFormContext<DatosDeCategoria>();
  return (
    <fieldset className="space-y-2">
      <legend className="text-[13px] font-semibold text-slate-600">Ícono</legend>
      <div className="flex flex-wrap gap-2">
        {ICONOS.map((icono) => (
          <label
            key={icono}
            className="relative grid size-12 cursor-pointer place-items-center rounded-2xl bg-slate-50 text-2xl transition-all hover:bg-slate-100 has-checked:bg-white has-checked:shadow-md has-checked:ring-2 has-checked:ring-slate-900 has-focus-visible:ring-2 has-focus-visible:ring-slate-900"
          >
            <input
              type="radio"
              value={icono}
              aria-label={icono}
              className="absolute inset-0 cursor-pointer appearance-none rounded-2xl"
              {...register('icono')}
            />
            <span aria-hidden="true">{icono}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** La foto de la categoría: se sube al elegirla y queda guardada con la categoría. */
function Foto({ subida }: { subida: SubidaDeFoto }) {
  const { control } = useFormContext<DatosDeCategoria>();
  const [foto, nombre] = useWatch({ control, name: ['foto', 'nombre'] });
  const { mensaje, subiendo, elegir } = subida;
  const url = urlDeFoto(foto || null, leerEntornoPublico().NEXT_PUBLIC_SUPABASE_URL);
  return (
    <div className="space-y-2">
      <label htmlFor="foto" className="block text-[13px] font-semibold text-slate-600">
        Foto
      </label>
      <div className="flex flex-wrap items-center gap-4">
        {url ? (
          <Image
            src={url}
            alt={`Foto de ${nombre}`}
            width={112}
            height={112}
            className="aspect-square w-28 rounded-[20px] object-cover shadow-md"
          />
        ) : (
          <span className="grid size-28 place-items-center rounded-[20px] bg-slate-50 text-slate-300">
            <ImageUp size={28} aria-hidden="true" />
          </span>
        )}
        {/* El selector va invisible encima del botón: así el texto es nuestro y no el del navegador. */}
        <span className="relative inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-[13px] font-semibold text-white transition-colors focus-within:ring-2 focus-within:ring-slate-900 focus-within:ring-offset-2 hover:bg-slate-800 has-disabled:opacity-60">
          <ImageUp size={15} aria-hidden="true" />
          <span aria-hidden="true">{url ? 'Cambiar foto' : 'Elegir foto'}</span>
          <input
            id="foto"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={subiendo}
            onChange={(e) => elegir(e.target.files?.[0])}
            className="absolute inset-0 cursor-pointer rounded-full opacity-0 disabled:cursor-default"
          />
        </span>
      </div>
      {subiendo ? <p className="text-xs text-slate-500">Subiendo la foto…</p> : null}
      <ErrorDeEnvio mensaje={mensaje} />
    </div>
  );
}

type Props = { inicial: DatosDeCategoria; subida: SubidaDeFoto };

/** Lo que el cliente ve de la categoría en la carta: nombre, subtítulo, ícono y foto. */
export function DatosDeLaCategoria({ inicial, subida }: Props) {
  const { register, formState } = useFormContext<DatosDeCategoria>();
  const registro = conValorInicial(register, inicial);
  const { errors } = formState;
  return (
    <Bloque titulo="La categoría" nota="Cómo aparece en la carta." icono={Tags} tono="violeta">
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2">
          <Entrada
            id="nombre"
            etiqueta="Nombre"
            error={errors.nombre?.message}
            {...registro('nombre')}
          />
          <Entrada
            id="subtitulo"
            etiqueta="Subtítulo"
            ayuda="Opcional. Va debajo del nombre."
            error={errors.subtitulo?.message}
            {...registro('subtitulo')}
          />
        </div>
        <ElegirIcono />
        <Foto subida={subida} />
      </div>
    </Bloque>
  );
}
