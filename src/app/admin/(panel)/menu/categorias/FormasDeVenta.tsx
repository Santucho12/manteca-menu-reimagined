'use client';

import { ArrowDown, ArrowUp, Info, Plus, Ruler, Trash2, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Controller, useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { Boton } from '@/components/bento/Botones';
import { Entrada } from '@/components/bento/Campos';
import { Opciones } from '@/components/bento/Formulario';
import { Bloque } from '@/components/bento/Grilla';
import { Interruptor } from '@/components/bento/Interruptor';
import { Pregunta } from '@/components/bento/Pregunta';
import type { DatosDeCategoria } from '@/lib/menu/esquemas';
import {
  avisoAlQuitar,
  formasParaAgregar,
  fraseDeLaForma,
  type FormaComun,
} from '@/lib/menu/formasDeVenta';
import { cn } from '@/lib/utils';

const MAXIMO = 6;
const COMO_SE_CUENTA = [
  { valor: 'unidades', texto: 'Por unidades' },
  { valor: 'gramos', texto: 'Por peso' },
  { valor: '', texto: 'No se cuenta' },
];
const nueva = (forma: Partial<FormaComun> = {}) => ({
  id: '',
  nombre: forma.nombre ?? '',
  compartido: '',
  compartidoOriginal: '',
  medida: forma.medida ?? ('' as const),
  cantidad: forma.cantidad ?? '',
});

type PropsDeIcono = {
  icono: LucideIcon;
  etiqueta: string;
  rojo?: boolean;
  disabled: boolean;
  onClick: () => void;
};

function Icono({ icono: Dibujo, etiqueta, rojo, ...resto }: PropsDeIcono) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      className={cn(
        // Con el dedo, del tamaño que se toca sin errarle (pedido 206).
        'grid size-9 place-items-center rounded-full text-slate-400 transition-all active:scale-95 disabled:opacity-30 pointer-coarse:size-11',
        rojo ? 'hover:bg-rose-50 hover:text-rose-600' : 'hover:bg-white hover:text-slate-900',
      )}
      {...resto}
    >
      <Dibujo size={15} strokeWidth={2.2} aria-hidden="true" />
    </button>
  );
}

type PropsDeForma = {
  i: number;
  total: number;
  conPrecio: boolean;
  mover: (desde: number, hasta: number) => void;
  quitar: (i: number) => void;
};

/** El número de la forma y sus botones para moverla o quitarla. */
function Cabeza({ i, total, mover, quitar }: Omit<PropsDeForma, 'conPrecio'>) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="grid size-7 place-items-center rounded-full bg-slate-900 text-xs font-bold text-white">
        {i + 1}
      </span>
      <div className="flex items-center">
        <Icono
          icono={ArrowUp}
          etiqueta={`Subir la forma de venta ${i + 1}`}
          disabled={i === 0}
          onClick={() => mover(i, i - 1)}
        />
        <Icono
          icono={ArrowDown}
          etiqueta={`Bajar la forma de venta ${i + 1}`}
          disabled={i === total - 1}
          onClick={() => mover(i, i + 1)}
        />
        <Icono
          icono={Trash2}
          rojo
          etiqueta={`Quitar la forma de venta ${i + 1}`}
          disabled={total === 1}
          onClick={() => quitar(i)}
        />
      </div>
    </div>
  );
}

/** Quitar una forma que ya estaba guardada se lleva sus precios y recetas: se pregunta antes. */
function CabezaConPregunta({ quitar, ...resto }: Omit<PropsDeForma, 'conPrecio'>) {
  const { getValues } = useFormContext<DatosDeCategoria>();
  const [aviso, setAviso] = useState<string | null>(null);
  const pedir = (i: number) => {
    const pregunta = avisoAlQuitar(getValues(`presentaciones.${i}`));
    if (pregunta) setAviso(pregunta);
    else quitar(i);
  };
  return (
    <>
      <Cabeza {...resto} quitar={pedir} />
      {aviso ? (
        <Pregunta
          titulo={aviso}
          lista={[]}
          enviando={false}
          alConfirmar={() => quitar(resto.i)}
          alVolver={() => setAviso(null)}
        />
      ) : null}
    </>
  );
}

/** Una forma de venta: cómo se llama, cómo se cuenta, cuánto trae y, si es para todos, su precio. */
function Forma({ i, total, conPrecio, mover, quitar }: PropsDeForma) {
  const { register, control, formState } = useFormContext<DatosDeCategoria>();
  const forma = useWatch({ control, name: `presentaciones.${i}` });
  const errores = formState.errors.presentaciones?.[i];
  return (
    <li className="space-y-4 rounded-[22px] bg-slate-50 p-4 md:p-5">
      <CabezaConPregunta i={i} total={total} mover={mover} quitar={quitar} />
      <div className={cn('grid gap-3', conPrecio && 'md:grid-cols-[minmax(0,1fr)_12rem]')}>
        <Entrada
          id={`presentacion-${i}`}
          etiqueta="Se vende por"
          placeholder="Ej.: Docena"
          className="bg-white"
          error={errores?.nombre?.message}
          {...register(`presentaciones.${i}.nombre`)}
        />
        {conPrecio ? (
          <Entrada
            id={`compartido-${i}`}
            etiqueta="Precio para todos"
            prefijo="$"
            inputMode="numeric"
            className="bg-white"
            error={errores?.compartido?.message}
            {...register(`presentaciones.${i}.compartido`)}
          />
        ) : null}
      </div>
      <div className="grid items-end gap-3 md:grid-cols-[minmax(0,1fr)_12rem]">
        <Controller
          control={control}
          name={`presentaciones.${i}.medida`}
          render={({ field }) => (
            <Opciones
              nombre={`medida-${i}`}
              etiqueta="¿Cómo se cuenta?"
              opciones={COMO_SE_CUENTA}
              valor={field.value ?? ''}
              alCambiar={field.onChange}
            />
          )}
        />
        {forma?.medida ? (
          <Entrada
            id={`cantidad-${i}`}
            etiqueta={forma.medida === 'gramos' ? '¿Cuántos gramos?' : '¿Cuántas unidades trae?'}
            inputMode="numeric"
            miles
            placeholder={forma.medida === 'gramos' ? '250' : '12'}
            className="bg-white"
            error={errores?.cantidad?.message}
            {...register(`presentaciones.${i}.cantidad`)}
          />
        ) : null}
      </div>
      <p className="flex items-center gap-2 rounded-2xl bg-white px-3.5 py-2.5 text-[13px] text-slate-600">
        <Info size={14} aria-hidden="true" className="shrink-0 text-blue-600" />
        {fraseDeLaForma(forma ?? {})}
      </p>
    </li>
  );
}

/** Los atajos para sumar las formas de siempre, y una vacía para la que no está. */
function Agregar({
  nombres,
  lleno,
  agregar,
}: {
  nombres: string[];
  lleno: boolean;
  agregar: (f?: FormaComun) => void;
}) {
  const comunes = formasParaAgregar(nombres);
  return (
    <div className="space-y-2">
      <p className="text-[13px] font-semibold text-slate-600">Agregar una forma de venta</p>
      <div className="flex flex-wrap gap-2">
        {comunes.map((f) => (
          <Boton
            key={f.nombre}
            tamano="chico"
            icono={Plus}
            disabled={lleno}
            onClick={() => agregar(f)}
          >
            {f.nombre}
          </Boton>
        ))}
        <Boton
          tamano="chico"
          estilo="fantasma"
          icono={Plus}
          disabled={lleno}
          onClick={() => agregar()}
        >
          Otra
        </Boton>
      </div>
      {lleno ? <p className="text-xs text-slate-500">Llegaste al máximo de {MAXIMO}.</p> : null}
    </div>
  );
}

/** Cómo se vende lo de la categoría y, si es igual para todos sus productos, a qué precio. */
export function FormasDeVenta() {
  const { control, formState } = useFormContext<DatosDeCategoria>();
  const { fields, append, remove, move } = useFieldArray({ control, name: 'presentaciones' });
  const [conPrecio, formas] = useWatch({ control, name: ['precioCompartido', 'presentaciones'] });
  const errores = formState.errors.presentaciones;
  const general = errores?.root?.message ?? errores?.message;
  return (
    <Bloque
      titulo="Cómo se vende"
      nota="Las formas en que el cliente puede pedir lo de esta categoría."
      icono={Ruler}
      tono="azul"
    >
      <div className="space-y-5">
        <p className="rounded-2xl bg-blue-50/70 px-4 py-3 text-[13px] text-blue-900">
          Por ejemplo, las facturas se venden por <b>Unidad</b>, <b>Media docena</b> y <b>Docena</b>
          ; el pan, <b>Por cuarto</b> o <b>Por kilo</b>. Decir cuánto trae cada una le permite a
          Vender armar la docena surtida y cobrar por peso.
        </p>
        <Controller
          control={control}
          name="precioCompartido"
          render={({ field }) => (
            <div className="space-y-1 rounded-2xl ring-1 ring-slate-200 p-4">
              <Interruptor
                prendido={field.value}
                cambiar={() => field.onChange(!field.value)}
                texto="Mismo precio para todos los productos"
              />
              <p className="pl-14 text-xs text-slate-500">
                Prendido, el precio de cada forma se carga acá una sola vez. Apagado, cada producto
                lleva el suyo.
              </p>
            </div>
          )}
        />
        <fieldset aria-label="Cómo se vende">
          <ul className="space-y-3">
            {fields.map((campo, i) => (
              <Forma
                key={campo.id}
                i={i}
                total={fields.length}
                conPrecio={conPrecio}
                mover={move}
                quitar={remove}
              />
            ))}
          </ul>
        </fieldset>
        {general ? <p className="text-xs font-medium text-rose-600">{general}</p> : null}
        <Agregar
          nombres={(formas ?? []).map((f) => f.nombre ?? '')}
          lleno={fields.length >= MAXIMO}
          agregar={(f) => append(nueva(f))}
        />
      </div>
    </Bloque>
  );
}
