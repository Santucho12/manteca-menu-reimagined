'use client';

import { CreditCard } from 'lucide-react';
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form';
import { Entrada } from '@/components/bento/Campos';
import { FechaConAtajos, Opciones } from '@/components/bento/Formulario';
import { Bloque } from '@/components/bento/Grilla';
import { MEDIOS_DE_COMPRA, type DatosDeCompras } from '@/lib/compras/esquemas';
import { nombreDeMedio } from '@/lib/gastos/pantalla';
import { sumarDias } from '@/lib/reportes/periodos';
import { UsarElSaldo } from './SaldoAFavor';

type Props = { formulario: UseFormReturn<DatosDeCompras>; indice: number; hoy: string };

const PAGOS = [
  { valor: 'pagada', texto: 'Ya lo pagué' },
  { valor: 'por_pagar', texto: 'Lo pago el…' },
];
const MEDIOS = MEDIOS_DE_COMPRA.map((m) => ({ valor: m, texto: nombreDeMedio(m) }));
const enDias = (hoy: string) =>
  [7, 15, 30].map((dias) => ({ texto: `En ${dias} días`, fecha: sumarDias(hoy, dias) }));
const recien = (hoy: string) => [
  { texto: 'Hoy', fecha: hoy },
  { texto: 'Ayer', fecha: sumarDias(hoy, -1) },
];

/** Por pagar: cuándo vence (va a Próximos pagos). Pagada: con qué y cuándo (va a Pagados). */
function CuandoYComo({ formulario, indice, hoy }: Props) {
  const { control, formState } = formulario;
  const errores = formState.errors.compras?.[indice];
  const pago = useWatch({ control, name: `compras.${indice}.pago` });
  if (pago === 'por_pagar') {
    return (
      <Controller
        control={control}
        name={`compras.${indice}.vencimiento`}
        render={({ field }) => (
          <FechaConAtajos
            id={`vencimiento-${indice}`}
            etiqueta="Lo pago el"
            valor={field.value}
            alCambiar={field.onChange}
            atajos={enDias(hoy)}
            error={errores?.vencimiento?.message}
          />
        )}
      />
    );
  }
  if (pago !== 'pagada') return null;
  return (
    <>
      <Controller
        control={control}
        name={`compras.${indice}.medio`}
        render={({ field }) => (
          <Opciones
            nombre={`medio-${indice}`}
            etiqueta="Cómo lo pagaste"
            opciones={MEDIOS}
            valor={field.value}
            alCambiar={field.onChange}
          />
        )}
      />
      <Controller
        control={control}
        name={`compras.${indice}.fechaDePago`}
        render={({ field }) => (
          <FechaConAtajos
            id={`fecha-de-pago-${indice}`}
            etiqueta="Día del pago"
            valor={field.value}
            alCambiar={field.onChange}
            hasta={hoy}
            atajos={recien(hoy)}
            error={errores?.fechaDePago?.message}
          />
        )}
      />
    </>
  );
}

/** El pago de un proveedor (pedido 199): ya pagado o con su fecha, y los otros cargos. */
export function PagoDelProveedor({ saldoCentavos, ...props }: Props & { saldoCentavos: number }) {
  const { formulario, indice } = props;
  const errores = formulario.formState.errors.compras?.[indice];
  return (
    <Bloque titulo="El pago" icono={CreditCard} tono="bien">
      <div className="space-y-5">
        <Controller
          control={formulario.control}
          name={`compras.${indice}.pago`}
          render={({ field }) => (
            <Opciones
              nombre={`pago-${indice}`}
              etiqueta="¿Ya lo pagaste?"
              opciones={PAGOS}
              valor={field.value}
              alCambiar={field.onChange}
              error={errores?.pago?.message}
            />
          )}
        />
        <CuandoYComo {...props} />
        <UsarElSaldo formulario={formulario} indice={indice} saldoCentavos={saldoCentavos} />
        <Entrada
          id={`otros-cargos-${indice}`}
          etiqueta="Otros cargos"
          prefijo="$"
          inputMode="decimal"
          ayuda="Flete, envío: lo que suma aparte de los artículos."
          error={errores?.otrosCargos?.message}
          {...formulario.register(`compras.${indice}.otrosCargos`)}
        />
      </div>
    </Bloque>
  );
}
