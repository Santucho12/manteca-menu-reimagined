import type { ChangeEvent, ChangeEventHandler, ComponentProps, ReactNode } from 'react';
import { atributosDeError, idDelError } from '@/lib/formularios/accesibilidad';
import { conPuntosDeMiles } from '@/lib/gastos/plata';
import { cn } from '@/lib/utils';

export const CAJA =
  'w-full rounded-2xl bg-slate-50 px-4 text-[15px] font-medium text-slate-900 ring-1 ring-transparent transition-all placeholder:text-slate-400 hover:bg-slate-100 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 aria-[invalid=true]:bg-rose-50 aria-[invalid=true]:ring-rose-300';

export function Envoltura({
  id,
  etiqueta,
  error,
  ayuda,
  children,
}: {
  id: string;
  etiqueta: string;
  error?: string;
  ayuda?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-semibold text-slate-600">
        {etiqueta}
      </label>
      {children}
      {error ? (
        <p id={idDelError(id)} className="text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : ayuda ? (
        <p className="text-xs text-slate-500">{ayuda}</p>
      ) : null}
    </div>
  );
}

type PropsDeEntrada = ComponentProps<'input'> & {
  id: string;
  etiqueta: string;
  error?: string;
  ayuda?: string;
  prefijo?: string;
  /** Pone los puntos de miles mientras se escribe; por defecto, en los montos ($). */
  miles?: boolean;
};

// Un monto lleva los puntos de miles puestos solos (Santiago, 2026-11-21): 2500000 queda
// 2.500.000. El cursor sigue junto al mismo dígito.
function conPuntos(
  evento: ChangeEvent<HTMLInputElement>,
  alCambiar?: ChangeEventHandler<HTMLInputElement>,
) {
  const campo = evento.currentTarget;
  const digitosAntes = campo.value.slice(0, campo.selectionStart ?? 0).replace(/\D/g, '').length;
  campo.value = conPuntosDeMiles(campo.value);
  let vistos = 0;
  const posicion = [...campo.value].findIndex((c) => /\d/.test(c) && ++vistos === digitosAntes);
  const cursor = digitosAntes === 0 ? 0 : posicion + 1;
  campo.setSelectionRange(cursor, cursor);
  alCambiar?.(evento);
}

/** Un campo de una línea, grande y suave; con prefijo ($) para los montos. */
export function Entrada({
  id,
  etiqueta,
  error,
  ayuda,
  prefijo,
  miles = prefijo === '$',
  className,
  onChange,
  ...resto
}: PropsDeEntrada) {
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda}>
      <div className="relative">
        {prefijo ? (
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-slate-400">
            {prefijo}
          </span>
        ) : null}
        <input
          id={id}
          {...atributosDeError(id, error)}
          {...resto}
          onChange={miles ? (e) => conPuntos(e, onChange) : onChange}
          className={cn(CAJA, 'h-12', prefijo && 'pl-8', className)}
        />
      </div>
    </Envoltura>
  );
}

type PropsDeTexto = ComponentProps<'textarea'> & {
  id: string;
  etiqueta: string;
  error?: string;
  ayuda?: string;
};

/**
 * Un campo de varias líneas. Crece con lo escrito: con tres renglones fijos, en el celular el
 * cuarto quedaba cortado por la mitad (pedido 206).
 */
export function Texto({ id, etiqueta, error, ayuda, className, ...resto }: PropsDeTexto) {
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda}>
      <textarea
        id={id}
        rows={3}
        {...atributosDeError(id, error)}
        {...resto}
        className={cn(CAJA, 'field-sizing-content min-h-24 resize-none py-3', className)}
      />
    </Envoltura>
  );
}

type Opcion = { valor: string; texto: string };
type PropsDeLista = ComponentProps<'select'> & {
  id: string;
  etiqueta: string;
  error?: string;
  opciones: Opcion[];
};

/** Un desplegable con el mismo aspecto que los campos. */
export function Lista({ id, etiqueta, error, opciones, className, ...resto }: PropsDeLista) {
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error}>
      <select
        id={id}
        {...atributosDeError(id, error)}
        {...resto}
        className={cn(CAJA, 'h-12 cursor-pointer', className)}
      >
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
    </Envoltura>
  );
}

/** El error de un envío, arriba del botón. */
export function ErrorDeEnvio({ mensaje }: { mensaje: string | null }) {
  if (!mensaje) return null;
  return (
    <p
      role="alert"
      className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"
    >
      {mensaje}
    </p>
  );
}
