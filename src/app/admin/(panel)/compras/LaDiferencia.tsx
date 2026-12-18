'use client';

import { Scale } from 'lucide-react';
import { Controller, useWatch, type Control, type FieldErrors } from 'react-hook-form';
import { FechaConAtajos, Opciones } from '@/components/bento/Formulario';
import { Bloque } from '@/components/bento/Grilla';
import {
  ID_DE_LA_DIFERENCIA,
  opcionesDeLaDiferencia,
  textoDeLaDiferencia,
  type DiferenciaElegida,
} from '@/lib/compras/diferencia';

type ConDiferencia = { diferencia: DiferenciaElegida };
type Props = {
  control: Control<ConDiferencia>;
  errores?: FieldErrors<ConDiferencia>;
  /** Lo pagado menos lo que vino: más de cero, se pagó de más. */
  saldo: number;
  deCaja: boolean;
  /** Por pagar, la diferencia es con la factura (pedido 229). */
  pagada?: boolean;
};

/** Si lo pagado y lo que vino no dan lo mismo, qué pasó con la diferencia (pedido 190). */
export function LaDiferencia({ control, errores, saldo, deCaja, pagada = true }: Props) {
  const como = useWatch({ control, name: 'diferencia.como' });
  if (saldo === 0) return null;
  const opciones = opcionesDeLaDiferencia(saldo, deCaja, pagada);
  const elegida = opciones.some((o) => o.valor === como) ? como : '';
  // Se quiso guardar sin elegir: en rojo hasta que se elija (pedido 196).
  const marcada = elegida === '' ? errores?.diferencia?.como?.message : undefined;
  return (
    <Bloque
      id={ID_DE_LA_DIFERENCIA}
      titulo="La diferencia"
      nota={textoDeLaDiferencia(saldo, pagada)}
      icono={Scale}
      tono={marcada ? 'mal' : 'naranja'}
      className={marcada ? 'outline-2 outline-rose-400' : ''}
    >
      <div className="space-y-5">
        <Controller
          control={control}
          name="diferencia.como"
          render={({ field }) => (
            <Opciones
              nombre="diferencia"
              etiqueta="¿Qué pasó?"
              opciones={opciones}
              valor={elegida}
              alCambiar={field.onChange}
              error={marcada}
            />
          )}
        />
        {elegida === 'por_pagar' ? (
          <Controller
            control={control}
            name="diferencia.vencimiento"
            render={({ field }) => (
              <FechaConAtajos
                id="vencimiento-de-la-diferencia"
                etiqueta="Vence el"
                valor={field.value}
                alCambiar={field.onChange}
                error={errores?.diferencia?.vencimiento?.message}
              />
            )}
          />
        ) : null}
        {deCaja ? (
          <p className="text-[13px] text-slate-500">
            Lo pagó la caja: lo pagado se corrige desde Caja.
          </p>
        ) : null}
      </div>
    </Bloque>
  );
}
