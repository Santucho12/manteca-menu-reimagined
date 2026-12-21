'use client';

import { Package, Plus, Trash2 } from 'lucide-react';
import { get, useFieldArray, useWatch, type FieldError, type UseFormReturn } from 'react-hook-form';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio, Lista } from '@/components/bento/Campos';
import { Bloque } from '@/components/bento/Grilla';
import { esBonificado } from '@/lib/compras/esquemas';
import type { FormaParaComprar } from '@/lib/compras/formas';
import { opcionesDeFormas, precioAlElegir } from '@/lib/compras/pantalla';
import { cn } from '@/lib/utils';

type ConRenglones = { renglones: { formaId: string; cantidad: string; precio: string }[] };
type Campo = 'formaId' | 'cantidad' | 'precio';
type ErroresDelRenglon = Partial<Record<Campo, FieldError>> | undefined;
type Props = {
  formulario: UseFormReturn<ConRenglones>;
  formas: FormaParaComprar[];
  /** Sin proveedor elegido no hay formas para ofrecer: se avisa. */
  sinProveedor: boolean;
  /** Dónde están los renglones: en una compra nueva, los de cada proveedor (pedido 199). */
  nombre?: string;
  titulo?: string;
};

// Los nombres de los campos, dentro de la compra que sea: el formulario no los conoce de antemano.
const ruta = <C extends Campo>(nombre: string, indice: number, campo: C) =>
  `${nombre}.${indice}.${campo}` as `renglones.${number}.${C}`;

function Renglon({
  formulario,
  formas,
  nombre,
  indice,
  quitar,
}: Pick<Props, 'formulario' | 'formas'> & { nombre: string; indice: number; quitar: () => void }) {
  const errores = get(formulario.formState.errors, `${nombre}.${indice}`) as ErroresDelRenglon;
  const alElegir = (evento: { target: { value: string } }) => {
    const precio = precioAlElegir(formas, evento.target.value);
    formulario.setValue(ruta(nombre, indice, 'precio'), precio);
  };
  const precio = useWatch({ control: formulario.control, name: ruta(nombre, indice, 'precio') });
  return (
    <li className="grid items-start gap-3 rounded-[22px] bg-slate-50 p-4 md:grid-cols-[minmax(0,1fr)_8rem_10rem_auto]">
      <Lista
        id={`${nombre}-forma-${indice}`}
        etiqueta="Qué"
        opciones={opcionesDeFormas(formas)}
        className="bg-white"
        error={errores?.formaId?.message}
        {...formulario.register(ruta(nombre, indice, 'formaId'), { onChange: alElegir })}
      />
      <Entrada
        id={`${nombre}-cantidad-${indice}`}
        etiqueta="Cantidad"
        inputMode="decimal"
        className="bg-white"
        error={errores?.cantidad?.message}
        {...formulario.register(ruta(nombre, indice, 'cantidad'))}
      />
      <Entrada
        id={`${nombre}-precio-${indice}`}
        etiqueta="Precio de cada una"
        prefijo="$"
        inputMode="decimal"
        className="bg-white"
        ayuda={esBonificado(precio ?? '') ? 'Bonificado: no suma.' : undefined}
        error={errores?.precio?.message}
        {...formulario.register(ruta(nombre, indice, 'precio'))}
      />
      <button
        type="button"
        onClick={quitar}
        aria-label={`Quitar artículo ${indice + 1}`}
        title="Quitar"
        className={cn(
          'grid size-10 place-items-center self-end rounded-full text-slate-400 transition-colors',
          'hover:bg-rose-50 hover:text-rose-600 md:mb-1',
        )}
      >
        <Trash2 size={16} aria-hidden="true" />
      </button>
    </li>
  );
}

/** Los artículos de una compra: qué forma de compra, cuánto y a qué precio. */
export function Renglones({
  sinProveedor,
  nombre = 'renglones',
  titulo = 'Lo que vino',
  ...props
}: Props) {
  const control = props.formulario.control;
  const renglones = useFieldArray({ control, name: nombre as 'renglones' });
  const error = (get(props.formulario.formState.errors, nombre) as FieldError | undefined)?.message;
  return (
    <Bloque
      titulo={titulo}
      nota="Cada artículo, una forma de compra de Materia prima."
      icono={Package}
      tono="naranja"
    >
      <div className="space-y-3">
        {sinProveedor ? (
          <p className="rounded-2xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
            Elegí el proveedor para ver lo que se le compra.
          </p>
        ) : (
          <ul className="space-y-3">
            {renglones.fields.map((campo, indice) => (
              <Renglon
                key={campo.id}
                {...props}
                nombre={nombre}
                indice={indice}
                quitar={() => renglones.remove(indice)}
              />
            ))}
          </ul>
        )}
        <ErrorDeEnvio mensaje={error ?? null} />
        <Boton
          tamano="chico"
          icono={Plus}
          disabled={sinProveedor}
          onClick={() => renglones.append({ formaId: '', cantidad: '', precio: '' })}
        >
          Agregar artículo
        </Boton>
      </div>
    </Bloque>
  );
}
