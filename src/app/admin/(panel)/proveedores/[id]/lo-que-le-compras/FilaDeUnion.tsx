import { Info, Trash2 } from 'lucide-react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { Entrada, Lista } from '@/components/bento/Campos';

type Opcion = { valor: string; texto: string };

type Props = {
  indice: number;
  opciones: Opcion[];
  registro: { formaId: UseFormRegisterReturn; precio: UseFormRegisterReturn };
  errores?: { formaId?: { message?: string }; precio?: { message?: string } };
  quitar?: () => void;
};

/** Una fila de lo que se le compra: qué (de Materia prima) y, si se sabe, a cuánto. */
export function FilaDeUnion({ indice, opciones, registro, errores, quitar }: Props) {
  return (
    <li className="grid items-start gap-3 rounded-[22px] bg-slate-50 p-4 md:grid-cols-[minmax(0,1fr)_10rem_auto]">
      <Lista
        id={`forma-${indice}`}
        etiqueta="Qué le comprás"
        opciones={opciones}
        className="bg-white"
        error={errores?.formaId?.message}
        {...registro.formaId}
      />
      <Entrada
        id={`precio-${indice}`}
        etiqueta="Precio de referencia"
        prefijo="$"
        inputMode="decimal"
        className="bg-white"
        ayuda="Opcional."
        error={errores?.precio?.message}
        {...registro.precio}
      />
      {quitar ? (
        <button
          type="button"
          onClick={quitar}
          aria-label={`Quitar ${indice + 1}`}
          title="Quitar"
          className="grid size-10 place-items-center self-end rounded-full text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 md:mb-1"
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      ) : null}
    </li>
  );
}

/** Qué es el precio de referencia: sin esto no se entiende para qué se carga (Santiago, 2026-11-24). */
export const QueEsElPrecioDeReferencia = () => (
  <p className="flex gap-2 rounded-2xl bg-blue-50 px-4 py-3 text-[13px] leading-relaxed text-blue-900">
    <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-blue-600" />
    <span>
      <strong className="font-semibold">El precio de referencia</strong> es lo que te cobra hoy por
      esa presentación, si lo sabés. Con eso ya se calcula el costo de las recetas que usan el
      insumo. Es provisorio: cuando le cargás la primera compra, pasa a valer lo que le pagaste de
      verdad, y la referencia queda guardada por si anulás esa compra.
    </span>
  </p>
);
