'use client';

import { Cookie, Tag } from 'lucide-react';
import { Controller, useFormContext } from 'react-hook-form';
import { Entrada, Lista, Texto } from '@/components/bento/Campos';
import { Opciones } from '@/components/bento/Formulario';
import { Bloque } from '@/components/bento/Grilla';
import { Interruptor } from '@/components/bento/Interruptor';
import { conValorInicial } from '@/lib/formularios/valorInicial';
import type { DatosDeProducto } from '@/lib/menu/esquemas';
import { ayudaDelPrecio } from '@/lib/menu/pantalla';
import type { OpcionDeCategoria } from '@/lib/menu/usePreciosSegunCategoria';

const ETIQUETAS = [
  { valor: '', texto: 'Sin etiqueta' },
  { valor: 'mas_vendido', texto: 'Más vendido' },
  { valor: 'artesanal', texto: 'Artesanal' },
  { valor: 'nuevo', texto: 'Nuevo' },
];

type Props = { inicial: DatosDeProducto; opciones: OpcionDeCategoria[] };

/** Qué es el producto: su categoría, su nombre, cómo se presenta en la carta y si se muestra. */
export function DatosDelProducto({ inicial, opciones }: Props) {
  const { register, control, formState } = useFormContext<DatosDeProducto>();
  const registro = conValorInicial(register, inicial);
  const { errors } = formState;
  const categorias = [
    { valor: '', texto: 'Elegí una categoría' },
    ...opciones.map((o) => ({ valor: o.id, texto: o.nombre })),
  ];
  return (
    <Bloque titulo="El producto" icono={Cookie} tono="naranja">
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2">
          <Lista
            id="categoria"
            etiqueta="Categoría"
            opciones={categorias}
            error={errors.categoriaId?.message}
            {...registro('categoriaId')}
          />
          <Entrada
            id="nombre"
            etiqueta="Nombre"
            error={errors.nombre?.message}
            {...registro('nombre')}
          />
        </div>
        <Texto
          id="descripcion"
          etiqueta="Descripción"
          ayuda="Lo que lee el cliente debajo del nombre, en la carta."
          error={errors.descripcion?.message}
          {...registro('descripcion')}
        />
        <Controller
          control={control}
          name="etiqueta"
          render={({ field }) => (
            <Opciones
              nombre="etiqueta"
              etiqueta="Etiqueta"
              opciones={ETIQUETAS}
              valor={field.value}
              alCambiar={field.onChange}
            />
          )}
        />
        <Controller
          control={control}
          name="visible"
          render={({ field }) => (
            <Interruptor
              prendido={field.value}
              cambiar={() => field.onChange(!field.value)}
              texto="Se muestra en el menú"
            />
          )}
        />
      </div>
    </Bloque>
  );
}

/** Un precio por cada forma de venta de la categoría elegida, en pesos enteros. */
export function PreciosDelProducto({ categoria }: { categoria: OpcionDeCategoria | undefined }) {
  const { register, formState } = useFormContext<DatosDeProducto>();
  return (
    <Bloque titulo="Precios" nota="En pesos, sin puntos ni centavos." icono={Tag} tono="bien">
      {!categoria ? (
        <p className="rounded-2xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
          Elegí una categoría para cargar los precios.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {categoria.presentaciones.map((presentacion, i) => (
            <Entrada
              key={presentacion.id}
              id={`precio-${presentacion.id}`}
              etiqueta={`Precio de ${presentacion.nombre}`}
              prefijo="$"
              miles={false}
              inputMode="numeric"
              ayuda={ayudaDelPrecio(categoria.compartidos[i] ?? null, categoria.nombre)}
              error={formState.errors.precios?.[i]?.monto?.message}
              {...register(`precios.${i}.monto`)}
            />
          ))}
        </div>
      )}
    </Bloque>
  );
}
