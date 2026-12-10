'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Pencil, Save } from 'lucide-react';
import Link from 'next/link';
import { useForm, type UseFormRegisterReturn } from 'react-hook-form';
import { Boton } from '@/components/bento/Botones';
import { CAJA, Entrada, ErrorDeEnvio } from '@/components/bento/Campos';
import {
  esquemaMargenes,
  esquemaPackagingDeCategoria,
  type DatosDeMargenes,
  type DatosDePackaging,
} from '@/lib/costos/esquemas';
import { useGuardarConAviso } from '@/lib/costos/useGuardarConAviso';
import { cn } from '@/lib/utils';
import { guardarMargenesDesdeElPanel, guardarPackagingDesdeElPanel } from '../acciones';

const Listo = ({ texto }: { texto: string | null }) =>
  texto ? (
    <p
      role="status"
      className="flex items-center gap-1.5 text-[13px] font-semibold text-emerald-700"
    >
      <CheckCircle2 size={15} aria-hidden="true" /> {texto}
    </p>
  ) : null;

/** El recargo objetivo da el precio sugerido; debajo del mínimo, el producto avisa (pedido 222). */
export function FormularioDeMargenes({ inicial }: { inicial: DatosDeMargenes }) {
  const { register, handleSubmit, formState } = useForm<DatosDeMargenes>({
    resolver: zodResolver(esquemaMargenes),
    defaultValues: inicial,
  });
  const guardado = useGuardarConAviso(guardarMargenesDesdeElPanel, 'Guardamos los recargos.');
  const errores = formState.errors;
  return (
    <form onSubmit={handleSubmit(guardado.enviar)} noValidate className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Entrada
          id="objetivo"
          etiqueta="Recargo objetivo (%)"
          type="number"
          ayuda="Lo que querés ganar sobre el costo: da el precio sugerido."
          error={errores.objetivo?.message}
          {...register('objetivo', { valueAsNumber: true })}
        />
        <Entrada
          id="minimo"
          etiqueta="Recargo mínimo (%)"
          type="number"
          ayuda="Debajo de esto, el producto avisa en Inicio."
          error={errores.minimo?.message}
          {...register('minimo', { valueAsNumber: true })}
        />
      </div>
      <ErrorDeEnvio mensaje={guardado.error} />
      <Listo texto={guardado.listo} />
      <Boton type="submit" estilo="principal" icono={Save} disabled={guardado.enviando}>
        {guardado.enviando ? 'Guardando...' : 'Guardar recargos'}
      </Boton>
    </form>
  );
}

type FormaDelMenu = {
  /** La forma sola («Docena»): la categoría ya es el título del bloque. */
  forma: string;
  categoria: string;
  /** Cuánto es, del Menú («12 unidades»), o null si el Menú no lo dice. */
  medida: string | null;
  /** La categoría en el Menú, donde se cambia la medida. */
  enMenu: string;
};
export type FormaConPackaging = {
  presentacionId: string;
  forma: string;
  medida: string | null;
  agregado: string;
};

/** La forma y cuánto trae, como lo dice el Menú: acá solo se ve, el lápiz lleva a cambiarlo. */
function FormaYMedida({ forma, categoria, medida, enMenu }: FormaDelMenu) {
  return (
    <div className="min-w-0">
      <p className="text-sm font-semibold text-slate-900">{forma}</p>
      <p className="flex items-center gap-1.5 text-xs text-slate-500">
        {medida ?? 'Sin medida'}
        <Link
          href={enMenu}
          aria-label={`Cambiar ${categoria} · ${forma} en el Menú`}
          title="Cambiar en el Menú"
          className="grid size-5 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-900"
        >
          <Pencil size={11} aria-hidden="true" />
        </Link>
      </p>
    </div>
  );
}

type PropsDeFila = FormaDelMenu & { id: string; campo: UseFormRegisterReturn; error?: string };

/** Una forma en una línea: la forma y su gasto en packaging. */
function FilaDePackaging({ id, campo, error, ...forma }: PropsDeFila) {
  return (
    <div role="group" aria-label={`${forma.categoria} · ${forma.forma}`} className="py-3">
      <div className="grid grid-cols-[minmax(0,1fr)_9.5rem] items-end gap-3">
        <div className="self-center">
          <FormaYMedida {...forma} />
        </div>
        <div className="space-y-1">
          <label htmlFor={id} className="block text-[12px] font-semibold text-slate-600">
            Gasto en packaging<span className="sr-only"> de {forma.forma}</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
              $
            </span>
            <input
              id={id}
              inputMode="decimal"
              placeholder="Sin packaging"
              aria-invalid={!!error}
              {...campo}
              className={cn(
                CAJA,
                'h-10 bg-white pl-7 text-right ring-slate-200 placeholder:text-[13px]',
              )}
            />
          </div>
        </div>
      </div>
      {error ? <p className="mt-1 text-right text-xs font-medium text-rose-600">{error}</p> : null}
    </div>
  );
}

type PropsDePackaging = { categoria: string; enMenu: string; formas: FormaConPackaging[] };

/** El packaging de todas las formas de una categoría, con un solo Guardar (pedido 135). */
export function FormularioDePackaging({ categoria, enMenu, formas }: PropsDePackaging) {
  const { register, handleSubmit, formState } = useForm<DatosDePackaging>({
    resolver: zodResolver(esquemaPackagingDeCategoria),
    defaultValues: {
      formas: formas.map(({ presentacionId, agregado }) => ({ presentacionId, agregado })),
    },
  });
  const guardado = useGuardarConAviso(guardarPackagingDesdeElPanel, 'Guardado.');
  return (
    <form
      onSubmit={handleSubmit(guardado.enviar)}
      noValidate
      aria-label={`Packaging de ${categoria}`}
    >
      <div className="divide-y divide-slate-100">
        {formas.map((f, i) => (
          <FilaDePackaging
            key={f.presentacionId}
            id={`agregado-${f.presentacionId}`}
            forma={f.forma}
            categoria={categoria}
            medida={f.medida}
            enMenu={enMenu}
            campo={register(`formas.${i}.agregado`)}
            error={formState.errors.formas?.[i]?.agregado?.message}
          />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
        <ErrorDeEnvio mensaje={guardado.error} />
        <Listo texto={guardado.listo} />
        <Boton type="submit" tamano="chico" icono={Save} disabled={guardado.enviando}>
          {guardado.enviando ? 'Guardando...' : 'Guardar'}
        </Boton>
      </div>
    </form>
  );
}
