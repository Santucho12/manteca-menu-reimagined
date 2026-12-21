'use client';

import { Trash2, Truck } from 'lucide-react';
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form';
import { Entrada, Lista } from '@/components/bento/Campos';
import { FechaConAtajos } from '@/components/bento/Formulario';
import { Bloque } from '@/components/bento/Grilla';
import type { DatosDeCompras } from '@/lib/compras/esquemas';
import type { FormaParaComprar } from '@/lib/compras/formas';
import { saldoAFavorDe, type ATuFavor } from '@/lib/compras/nueva';
import { formasDelProveedor } from '@/lib/compras/pantalla';
import { sumarDias } from '@/lib/reportes/periodos';
import { Renglones } from '../Renglones';
import { PagoDelProveedor } from './PagoDelProveedor';
import { SaldoAFavor } from './SaldoAFavor';

export type Opcion = { valor: string; texto: string };
type Props = {
  formulario: UseFormReturn<DatosDeCompras>;
  indice: number;
  proveedores: Opcion[];
  formas: FormaParaComprar[];
  aFavor: ATuFavor[];
  hoy: string;
  /** Null con un solo proveedor: la compra necesita al menos uno. */
  quitar: (() => void) | null;
};

const atajos = (hoy: string) => [
  { texto: 'Hoy', fecha: hoy },
  { texto: 'Ayer', fecha: sumarDias(hoy, -1) },
];

const Quitar = ({ quitar }: { quitar: () => void }) => (
  <button
    type="button"
    onClick={quitar}
    className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-rose-600 transition-colors hover:bg-rose-50"
  >
    <Trash2 size={15} aria-hidden="true" /> Quitar
  </button>
);

/** Quién y cuándo. Cambiar de proveedor vacía los artículos y el saldo: eran del anterior. */
function ElProveedor({
  formulario,
  indice,
  proveedores,
  hoy,
  quitar,
}: Omit<Props, 'formas' | 'aFavor'>) {
  const { register, control, setValue, formState } = formulario;
  const errores = formState.errors.compras?.[indice];
  const vaciar = () => {
    setValue(`compras.${indice}.renglones`, []);
    setValue(`compras.${indice}.credito`, '');
  };
  return (
    <Bloque
      titulo={`Proveedor ${indice + 1}`}
      icono={Truck}
      tono="violeta"
      accion={quitar ? <Quitar quitar={quitar} /> : null}
    >
      <div className="space-y-5">
        <Lista
          id={`proveedor-${indice}`}
          etiqueta="Proveedor"
          opciones={proveedores}
          error={errores?.proveedorId?.message}
          {...register(`compras.${indice}.proveedorId`, { onChange: vaciar })}
        />
        <Controller
          control={control}
          name={`compras.${indice}.fecha`}
          render={({ field }) => (
            <FechaConAtajos
              id={`fecha-${indice}`}
              etiqueta="Día de la compra"
              valor={field.value}
              alCambiar={field.onChange}
              hasta={hoy}
              atajos={atajos(hoy)}
              error={errores?.fecha?.message}
            />
          )}
        />
        {/* Opcional: si ya la tiene; si no, se anota al editar lo que vino (Santiago, 2026-12-10). */}
        <Entrada
          id={`factura-${indice}`}
          etiqueta="Número de factura (opcional)"
          error={errores?.factura?.message}
          {...register(`compras.${indice}.factura`)}
        />
      </div>
    </Bloque>
  );
}

/** Un proveedor de la compra (pedido 199): quién, sus artículos y su pago. */
export function CompraDeUnProveedor({ formas, aFavor, ...props }: Props) {
  const { formulario, indice } = props;
  const name = `compras.${indice}.proveedorId` as const;
  const proveedorId = useWatch({ control: formulario.control, name });
  const saldoCentavos = saldoAFavorDe(aFavor, proveedorId);
  return (
    <>
      <ElProveedor {...props} />
      <SaldoAFavor centavos={saldoCentavos} />
      <Renglones
        formulario={formulario as never}
        nombre={`compras.${indice}.renglones`}
        formas={formasDelProveedor(formas, proveedorId)}
        sinProveedor={proveedorId === ''}
        titulo="Lo que pedís"
      />
      <PagoDelProveedor
        formulario={formulario}
        indice={indice}
        hoy={props.hoy}
        saldoCentavos={saldoCentavos}
      />
    </>
  );
}
