import { CalendarDays, Check } from 'lucide-react';
import type { ComponentProps } from 'react';
import { atributosDeError, idDelError } from '@/lib/formularios/accesibilidad';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { cn } from '@/lib/utils';
import { Calendario } from './Calendario';

type PropsDeFecha = {
  id: string;
  etiqueta: string;
  /** AAAA-MM-DD. */
  valor: string;
  alCambiar: (fecha: string) => void;
  /** Los días que se pueden elegir, inclusive. Hoy lo manda el servidor, no el navegador. */
  desde?: string;
  hasta?: string;
  atajos?: { texto: string; fecha: string }[];
  deshabilitado?: boolean;
  error?: string;
};

/** La fecha, con los atajos ("Hoy", "Ayer") en píldoras al lado. */
export function FechaConAtajos({
  id,
  etiqueta,
  valor,
  alCambiar,
  desde,
  hasta,
  atajos = [],
  deshabilitado,
  error,
}: PropsDeFecha) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-semibold text-slate-600">
        {etiqueta}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Calendario
          id={id}
          valor={valor}
          alElegir={alCambiar}
          desde={desde}
          hasta={hasta}
          deshabilitado={deshabilitado}
          atributos={atributosDeError(id, error)}
          clase="flex h-12 min-w-44 flex-1 items-center gap-2.5 rounded-2xl bg-slate-50 px-4 text-left text-[15px] font-semibold text-slate-900 outline-none transition-all hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-slate-900 disabled:opacity-60 aria-[invalid=true]:bg-rose-50 data-[state=open]:bg-white data-[state=open]:ring-2 data-[state=open]:ring-slate-900"
        >
          <CalendarDays size={17} aria-hidden="true" className="text-slate-400" />
          <span className="tabular-nums">
            {valor ? fechaParaMostrar(valor) : 'Elegí una fecha'}
          </span>
        </Calendario>
        {deshabilitado
          ? null
          : atajos.map((a) => (
              <button
                key={a.texto}
                type="button"
                onClick={() => alCambiar(a.fecha)}
                className={cn(
                  // Del alto del campo de fecha, al lado (pedido 210).
                  'h-12 rounded-full px-4 text-[13px] font-semibold transition-all active:scale-95',
                  a.fecha === valor
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
                )}
              >
                {a.texto}
              </button>
            ))}
      </div>
      {error ? (
        <p id={idDelError(id)} className="text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type PropsDeOpciones = {
  nombre: string;
  etiqueta: string;
  opciones: { valor: string; texto: string }[];
  valor: string;
  alCambiar: (valor: string) => void;
  /** Falta elegir: las píldoras van en rojo y abajo dice qué falta (pedido 196). */
  error?: string | undefined;
};

/** Opciones que se eligen tocando, en píldoras: por dentro, un grupo de radios. */
export function Opciones({ nombre, etiqueta, opciones, valor, alCambiar, error }: PropsDeOpciones) {
  return (
    <fieldset className="space-y-2" aria-describedby={error ? `${nombre}-error` : undefined}>
      <legend className="text-[13px] font-semibold text-slate-600">{etiqueta}</legend>
      <div className="flex flex-wrap gap-2">
        {opciones.map((o) => {
          const elegida = o.valor === valor;
          return (
            <label
              key={o.valor}
              className={cn(
                'flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-slate-900',
                elegida
                  ? 'bg-slate-900 text-white shadow-md'
                  : error
                    ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-300 hover:bg-rose-100'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
              )}
            >
              <input
                type="radio"
                name={nombre}
                value={o.valor}
                checked={elegida}
                onChange={() => alCambiar(o.valor)}
                className="sr-only"
              />
              {elegida ? <Check size={13} aria-hidden="true" /> : null}
              {o.texto}
            </label>
          );
        })}
      </div>
      {error ? (
        <p id={`${nombre}-error`} className="text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

type PropsDeCasilla = Omit<ComponentProps<'input'>, 'type'> & {
  id: string;
  etiqueta: string;
  ayuda?: string;
};

/** Una casilla con su etiqueta y, debajo, para qué sirve. */
export function Casilla({ id, etiqueta, ayuda, ...resto }: PropsDeCasilla) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-start gap-3 rounded-2xl bg-slate-50 p-4 transition-colors hover:bg-slate-100"
    >
      <input
        {...resto}
        id={id}
        type="checkbox"
        className="mt-0.5 size-5 shrink-0 accent-slate-900"
      />
      <span>
        <span className="block text-[15px] font-semibold text-slate-900">{etiqueta}</span>
        {ayuda ? <span className="block text-[13px] text-slate-500">{ayuda}</span> : null}
      </span>
    </label>
  );
}
