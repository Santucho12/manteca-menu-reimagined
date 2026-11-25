'use client';

import { Package, Plus, Trash2 } from 'lucide-react';
import { useFieldArray, type UseFormReturn } from 'react-hook-form';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio, Lista } from '@/components/bento/Campos';
import { Bloque } from '@/components/bento/Grilla';
import type { FormaParaComprar } from '@/lib/compras/formas';
import { opcionesDeFormas, precioAlElegir } from '@/lib/compras/pantalla';
import { cn } from '@/lib/utils';

type ConRenglones = { renglones: { formaId: string; cantidad: string; precio: string }[] };
type Props = {
  formulario: UseFormReturn<ConRenglones>;
  formas: FormaParaComprar[];
  conPrecio: boolean;
  /** Sin proveedor elegido no hay formas para ofrecer: se avisa. */
  sinProveedor: boolean;
};

function Renglon({
  formulario,
  formas,
  conPrecio,
  indice,
  quitar,
}: Omit<Props, 'sinProveedor'> & { indice: number; quitar: () => void }) {
  const errores = formulario.formState.errors.renglones?.[indice];
  const alElegir = (evento: { target: { value: string } }) => {
    if (!conPrecio) return;
    const actual = formulario.getValues(`renglones.${indice}.precio`) ?? '';
    const precio = precioAlElegir(formas, evento.target.value, actual);
    if (precio) formulario.setValue(`renglones.${indice}.precio`, precio);
  };
  return (
    <li
      className={cn(
        'grid items-start gap-3 rounded-[22px] bg-slate-50 p-4',
        conPrecio
          ? 'md:grid-cols-[minmax(0,1fr)_8rem_10rem_auto]'
          : 'md:grid-cols-[minmax(0,1fr)_8rem_auto]',
      )}
    >
      <Lista
        id={`forma-${indice}`}
        etiqueta={conPrecio ? 'Qué llegó' : 'Qué pedís'}
        opciones={opcionesDeFormas(formas)}
        className="bg-white"
        error={errores?.formaId?.message}
        {...formulario.register(`renglones.${indice}.formaId`, { onChange: alElegir })}
      />
      <Entrada
        id={`cantidad-${indice}`}
        etiqueta="Cantidad"
        inputMode="decimal"
        className="bg-white"
        error={errores?.cantidad?.message}
        {...formulario.register(`renglones.${indice}.cantidad`)}
      />
      {conPrecio ? (
        <Entrada
          id={`precio-${indice}`}
          etiqueta="Precio de cada una"
          prefijo="$"
          inputMode="decimal"
          className="bg-white"
          error={errores?.precio?.message}
          {...formulario.register(`renglones.${indice}.precio`)}
        />
      ) : null}
      <button
        type="button"
        onClick={quitar}
        aria-label={`Quitar artículo ${indice + 1}`}
        title="Quitar"
        className="grid size-10 place-items-center self-end rounded-full text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 md:mb-1"
      >
        <Trash2 size={16} aria-hidden="true" />
      </button>
    </li>
  );
}

/** Los renglones de una compra o de un pedido: qué forma de compra, cuánto y a qué precio. */
export function Renglones({ sinProveedor, ...props }: Props) {
  const renglones = useFieldArray({ control: props.formulario.control, name: 'renglones' });
  const error = props.formulario.formState.errors.renglones?.message;
  return (
    <Bloque
      titulo={props.conPrecio ? 'Lo que llegó' : 'Lo que pedís'}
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
