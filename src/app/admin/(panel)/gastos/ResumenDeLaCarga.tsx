'use client';

import { CalendarDays, ReceiptText, Save } from 'lucide-react';
import type { ReactNode } from 'react';
import { useWatch, type Control } from 'react-hook-form';
import { Boton, BotonEnlace } from '@/components/bento/Botones';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { Bloque } from '@/components/bento/Grilla';
import type { TipoDeCarga } from '@/lib/gastos/escritura';
import { MENSAJE_DE_REPETIDO, type DatosDeCarga } from '@/lib/gastos/esquemas';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { resumenDeLaCarga, saldoDelResumen } from '@/lib/gastos/tablero';
import { formatearPesos } from '@/lib/plata';
import { cn } from '@/lib/utils';

// Verde lo pagado, naranja lo que queda por pagar y violeta lo que se repite.
const FONDOS: Record<TipoDeCarga, string> = {
  gasto: 'from-emerald-500 to-emerald-700',
  porPagar: 'from-orange-500 to-orange-600',
  fijo: 'from-violet-500 to-violet-700',
};

/** Puede ser un gasto cargado dos veces; no bloquea: puede haber dos compras iguales el mismo día. */
function Repetido({ enviando, cargarIgual }: { enviando: boolean; cargarIgual: () => void }) {
  return (
    <div
      role="alertdialog"
      aria-labelledby="gasto-repetido"
      className="space-y-3 rounded-2xl bg-rose-50 p-4"
    >
      <p id="gasto-repetido" className="text-sm font-semibold text-rose-700">
        {MENSAJE_DE_REPETIDO} ¿Lo cargás igual?
      </p>
      <Boton estilo="oscuro" ancho disabled={enviando} onClick={cargarIgual}>
        Cargar igual
      </Boton>
    </div>
  );
}

/** Pagado en parte con saldo a favor: cuánto saldo se usó y cuánto se pagó de verdad (pedido 225). */
function SaldoUsado({ montoCentavos, creditoUsadoCentavos }: PropsDelSaldo) {
  const saldo = saldoDelResumen(montoCentavos, creditoUsadoCentavos);
  if (!saldo) return null;
  return (
    <dl
      aria-label="Lo que se pagó"
      className="mt-4 space-y-1.5 border-t border-white/25 pt-3 text-[13px]"
    >
      <div className="flex items-baseline justify-between gap-3">
        <dt className="text-white/80">Saldo a favor usado</dt>
        <dd className="font-semibold tabular-nums">{saldo.usado}</dd>
      </div>
      <div className="flex items-baseline justify-between gap-3">
        <dt className="text-white/80">Pagaste</dt>
        <dd className="font-semibold tabular-nums">{saldo.pagado}</dd>
      </div>
    </dl>
  );
}

type PropsDelSaldo = { montoCentavos: number | null; creditoUsadoCentavos: number };

type Props = {
  control: Control<DatosDeCarga>;
  enviando: boolean;
  mensaje: string | null;
  cargarIgual: () => void;
  nuevo: boolean;
  /** El saldo a favor que se usó al pagarlo, si se editó un gasto ya pagado (pedido 225). */
  creditoUsadoCentavos?: number;
  /** Debajo de los botones: quién lo cargó. */
  pie?: ReactNode;
};

/** Al costado: qué va a quedar anotado, por cuánto y cuándo, con los botones para guardar. */
export function ResumenDeLaCarga({ control, nuevo, pie, ...resto }: Props) {
  const { enviando, mensaje, cargarIgual, creditoUsadoCentavos = 0 } = resto;
  const [seRepite, yaPagado, monto, fecha] = useWatch({
    control,
    name: ['seRepite', 'yaPagado', 'monto', 'fecha'],
  });
  const resumen = resumenDeLaCarga({ seRepite, yaPagado, monto });
  return (
    <Bloque
      ancho="tercio"
      className="md:col-span-6 xl:sticky xl:top-6 xl:col-span-4"
      titulo="Resumen"
      icono={ReceiptText}
      tono="violeta"
    >
      <div
        className={cn(
          'rounded-[22px] bg-gradient-to-br p-5 text-white shadow-[0_18px_40px_-20px_rgba(15,23,42,0.6)]',
          FONDOS[resumen.tipo],
        )}
      >
        <p className="text-[13px] font-medium text-white/80">{resumen.titulo}</p>
        <p className="mt-1 break-words font-display text-4xl font-bold tracking-tight tabular-nums">
          {resumen.montoCentavos === null ? '$ —' : formatearPesos(resumen.montoCentavos)}
        </p>
        {fecha ? (
          <p className="mt-3 flex items-center gap-1.5 text-[13px] text-white/85">
            <CalendarDays size={14} aria-hidden="true" /> {fechaParaMostrar(fecha)}
          </p>
        ) : null}
        <SaldoUsado
          montoCentavos={resumen.montoCentavos}
          creditoUsadoCentavos={creditoUsadoCentavos}
        />
      </div>
      <div className="mt-5 space-y-2.5">
        {mensaje === MENSAJE_DE_REPETIDO ? (
          <Repetido enviando={enviando} cargarIgual={cargarIgual} />
        ) : (
          <ErrorDeEnvio mensaje={mensaje} />
        )}
        <Boton
          type="submit"
          estilo="principal"
          tamano="grande"
          ancho
          icono={Save}
          disabled={enviando}
        >
          {enviando ? 'Guardando...' : nuevo ? 'Cargar gasto' : 'Guardar cambios'}
        </Boton>
        <BotonEnlace href="/admin/gastos" estilo="cancelar" ancho>
          Cancelar
        </BotonEnlace>
      </div>
      {pie}
    </Bloque>
  );
}
