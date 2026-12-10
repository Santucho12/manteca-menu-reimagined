'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useFieldArray, type Control, type FieldErrors } from 'react-hook-form';
import { Entrada, Lista } from '@/components/bento/Campos';
import type { DatosDeCierre } from '@/lib/caja/esquemas';
import { opcionesDeCategoria } from '@/lib/caja/movimientos';
import type { Registro } from '@/lib/formularios/valorInicial';

type Categoria = { id: string; nombre: string };

type Props = {
  control: Control<DatosDeCierre>;
  registro: Registro<DatosDeCierre>;
  errors: FieldErrors<DatosDeCierre>;
  categorias?: Categoria[];
};

const SUMAR =
  'inline-flex h-10 pointer-coarse:h-11 items-center gap-1.5 rounded-full bg-slate-100 px-4 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-200';
const SACAR =
  'mb-1 grid size-10 shrink-0 place-items-center rounded-full text-rose-500 transition-colors hover:bg-rose-50';

/** Los ingresos de efectivo al turno: cuánto y de dónde vino (pedido 105). */
export function IngresosDeLaCarga({ control, registro, errors }: Props) {
  const { fields, append, remove } = useFieldArray({ control, name: 'ingresos' });
  return (
    <div className="space-y-3">
      {fields.map((ingreso, i) => (
        <div key={ingreso.id} className="flex items-end gap-2">
          <div className="grid flex-1 grid-cols-[1fr_1.3fr] gap-2">
            <Entrada
              id={`ingreso-${i}-monto`}
              etiqueta="Monto"
              prefijo="$"
              inputMode="decimal"
              error={errors.ingresos?.[i]?.monto?.message}
              {...registro(`ingresos.${i}.monto`)}
            />
            <Entrada
              id={`ingreso-${i}-detalle`}
              etiqueta="De dónde vino"
              error={errors.ingresos?.[i]?.detalle?.message}
              {...registro(`ingresos.${i}.detalle`)}
            />
          </div>
          <button
            type="button"
            aria-label="Sacar el ingreso"
            onClick={() => remove(i)}
            className={SACAR}
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => append({ monto: '', detalle: '', movimientoId: '' })}
        className={SUMAR}
      >
        <Plus size={14} aria-hidden="true" /> Agregar ingreso
      </button>
    </div>
  );
}

/** Los retiros de efectivo del turno: cuánto y quién. */
function Retiros({ control, registro, errors }: Props) {
  const { fields, append, remove } = useFieldArray({ control, name: 'retiros' });
  return (
    <div className="space-y-3">
      <h3 className="text-[15px] font-semibold">Retiros</h3>
      {fields.map((retiro, i) => (
        <div key={retiro.id} className="flex items-end gap-2">
          <div className="grid flex-1 grid-cols-[1fr_1.3fr] gap-2">
            <Entrada
              id={`retiro-${i}-monto`}
              etiqueta="Monto"
              prefijo="$"
              inputMode="decimal"
              error={errors.retiros?.[i]?.monto?.message}
              {...registro(`retiros.${i}.monto`)}
            />
            <Entrada
              id={`retiro-${i}-quien`}
              etiqueta="Quién retiró"
              error={errors.retiros?.[i]?.quien?.message}
              {...registro(`retiros.${i}.quien`)}
            />
          </div>
          <button
            type="button"
            aria-label="Sacar el retiro"
            onClick={() => remove(i)}
            className={SACAR}
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => append({ monto: '', quien: '', movimientoId: '' })}
        className={SUMAR}
      >
        <Plus size={14} aria-hidden="true" /> Agregar retiro
      </button>
    </div>
  );
}

/** Los gastos pagados con la plata de la caja: cuánto, en qué y la categoría obligatoria. */
function Gastos({ control, registro, errors, categorias = [] }: Props) {
  const { fields, append, remove } = useFieldArray({ control, name: 'gastos' });
  return (
    <div className="space-y-3">
      <h3 className="text-[15px] font-semibold">Gastos pagados con la caja</h3>
      {fields.map((gasto, i) => (
        <div key={gasto.id} className="flex items-end gap-2">
          <div className="grid flex-1 grid-cols-[1fr_1.3fr] gap-2">
            <Entrada
              id={`gasto-${i}-monto`}
              etiqueta="Monto"
              prefijo="$"
              inputMode="decimal"
              error={errors.gastos?.[i]?.monto?.message}
              {...registro(`gastos.${i}.monto`)}
            />
            <Entrada
              id={`gasto-${i}-descripcion`}
              etiqueta="En qué se gastó"
              error={errors.gastos?.[i]?.descripcion?.message}
              {...registro(`gastos.${i}.descripcion`)}
            />
            <div className="col-span-2">
              <Lista
                id={`gasto-${i}-categoria`}
                etiqueta="Categoría"
                opciones={opcionesDeCategoria(categorias)}
                error={errors.gastos?.[i]?.categoriaId?.message}
                {...registro(`gastos.${i}.categoriaId`)}
              />
            </div>
          </div>
          <button
            type="button"
            aria-label="Sacar el gasto"
            onClick={() => remove(i)}
            className={SACAR}
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => append({ monto: '', descripcion: '', categoriaId: '', gastoId: '' })}
        className={SUMAR}
      >
        <Plus size={14} aria-hidden="true" /> Agregar gasto
      </button>
    </div>
  );
}

/** Lo que salió de la caja: retiros en un lado, gastos en el otro. */
export function SalidasDeLaCarga(props: Props) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Retiros {...props} />
      <Gastos {...props} />
    </div>
  );
}
