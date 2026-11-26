'use client';

import {
  ArrowLeftRight,
  Banknote,
  CalendarDays,
  CreditCard,
  Moon,
  QrCode,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import type { FieldErrors } from 'react-hook-form';
import { Calendario } from '@/components/bento/Calendario';
import { Entrada } from '@/components/bento/Campos';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import type { DatosDeCierre } from '@/lib/caja/esquemas';
import type { Registro } from '@/lib/formularios/valorInicial';
import { cn } from '@/lib/utils';

type Medio = 'efectivo' | 'credito' | 'debito' | 'qr' | 'transferencia';
const MEDIOS: { medio: Medio; etiqueta: string; Icono: LucideIcon }[] = [
  { medio: 'efectivo', etiqueta: 'Efectivo', Icono: Banknote },
  { medio: 'credito', etiqueta: 'Tarjeta de crédito', Icono: CreditCard },
  { medio: 'debito', etiqueta: 'Tarjeta de débito', Icono: CreditCard },
  { medio: 'qr', etiqueta: 'QR', Icono: QrCode },
  { medio: 'transferencia', etiqueta: 'Transferencia', Icono: ArrowLeftRight },
];

const TURNOS = [
  {
    valor: '1',
    texto: 'Mediodía',
    Icono: Sun,
    prendido: 'peer-checked:bg-yellow-400 peer-checked:text-yellow-950',
  },
  {
    valor: '2',
    texto: 'Noche',
    Icono: Moon,
    prendido: 'peer-checked:bg-violet-600 peer-checked:text-white',
  },
] as const;

type PropsDeQue = {
  registro: Registro<DatosDeCierre>;
  inicial: Pick<DatosDeCierre, 'fecha' | 'turno'>;
  fijo: boolean;
  cambiarFecha: (fecha: string) => void;
  /** No se carga un cierre de un día que todavía no llegó. */
  hoy?: string;
  cambiarTurno: (turno: '1' | '2') => void;
};

/** Qué cierre se carga: el día y el turno. Editando, se muestran fijos. */
export function QueCierre({
  registro,
  inicial,
  fijo,
  cambiarFecha,
  cambiarTurno,
  hoy,
}: PropsDeQue) {
  const [fecha, setFecha] = useState(inicial.fecha);
  if (fijo) {
    return (
      <p className="font-display text-2xl font-bold">
        {fechaParaMostrar(inicial.fecha)} · {inicial.turno === '1' ? 'Mediodía' : 'Noche'}
      </p>
    );
  }
  const campoFecha = registro('fecha');
  const turno = registro('turno');
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
      <div className="flex-1 space-y-1.5">
        <label
          htmlFor="fecha-del-cierre"
          className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-600"
        >
          <CalendarDays size={14} aria-hidden="true" /> Fecha
        </label>
        <input type="hidden" {...campoFecha} />
        <Calendario
          id="fecha-del-cierre"
          valor={fecha}
          hasta={hoy}
          alElegir={(elegida) => {
            setFecha(elegida);
            cambiarFecha(elegida);
          }}
          clase="flex h-12 w-full items-center rounded-2xl bg-slate-50 px-4 text-left font-display text-lg font-bold tabular-nums text-slate-900 outline-none transition-colors hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-slate-900 data-[state=open]:bg-white data-[state=open]:ring-2 data-[state=open]:ring-slate-900"
        >
          {fechaParaMostrar(fecha)}
        </Calendario>
      </div>
      <fieldset className="flex gap-1 rounded-full bg-slate-100 p-1" aria-label="Turno">
        {TURNOS.map(({ valor, texto, Icono, prendido }) => (
          <label key={valor} className="cursor-pointer">
            <input
              type="radio"
              value={valor}
              {...turno}
              onChange={(e) => {
                void turno.onChange(e);
                cambiarTurno(valor);
              }}
              className="peer sr-only"
            />
            <span
              className={cn(
                'flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold text-slate-600 transition-all peer-focus-visible:ring-2 peer-focus-visible:ring-slate-900',
                prendido,
              )}
            >
              <Icono size={16} aria-hidden="true" /> {texto}
            </span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}

type PropsDeCampos = { registro: Registro<DatosDeCierre>; errors: FieldErrors<DatosDeCierre> };

/** El fondo con que arrancó y lo contado en la caja, medio por medio. */
export function LoContado({
  registro,
  errors,
  avisoDelFondo,
}: PropsDeCampos & { avisoDelFondo?: string | null }) {
  return (
    <div className="space-y-5">
      <Entrada
        id="fondoInicial"
        etiqueta="Fondo inicial"
        prefijo="$"
        inputMode="decimal"
        ayuda={avisoDelFondo ?? undefined}
        error={errors.fondoInicial?.message}
        {...registro('fondoInicial')}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {MEDIOS.map(({ medio, etiqueta, Icono }) => (
          <div key={medio} className="flex items-end gap-3">
            <span className="mb-1 grid size-10 shrink-0 place-items-center rounded-full bg-violet-50 text-violet-600">
              <Icono size={17} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <Entrada
                id={medio}
                etiqueta={etiqueta}
                prefijo="$"
                inputMode="decimal"
                error={errors[medio]?.message}
                {...registro(medio)}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export type TipoControlado = { canalId: string; nombre: string };

/** Lo facturado en cada tipo de venta que se controla: a ciegas, sin lo del sistema. */
export function LoFacturado({
  registro,
  errors,
  tipos,
}: PropsDeCampos & { tipos: TipoControlado[] }) {
  return (
    <div className="space-y-4">
      {tipos.map((tipo, i) => (
        <div key={tipo.canalId} className="grid items-start gap-4 sm:grid-cols-[1.4fr_1fr]">
          <Entrada
            id={`control-${i}-total`}
            etiqueta={`Facturado en ${tipo.nombre}`}
            prefijo="$"
            inputMode="decimal"
            error={errors.controles?.[i]?.total?.message}
            {...registro(`controles.${i}.total`)}
          />
          <Entrada
            id={`control-${i}-cantidad`}
            etiqueta={`Ventas en ${tipo.nombre} (opcional)`}
            inputMode="numeric"
            error={errors.controles?.[i]?.cantidad?.message}
            {...registro(`controles.${i}.cantidad`)}
          />
        </div>
      ))}
    </div>
  );
}
