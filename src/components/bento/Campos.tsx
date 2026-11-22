import type { ComponentProps, ReactNode } from 'react';
import { atributosDeError, idDelError } from '@/lib/formularios/accesibilidad';
import { cn } from '@/lib/utils';

const CAJA =
  'w-full rounded-2xl bg-slate-50 px-4 text-[15px] font-medium text-slate-900 ring-1 ring-transparent transition-all placeholder:text-slate-400 hover:bg-slate-100 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 aria-[invalid=true]:bg-rose-50 aria-[invalid=true]:ring-rose-300';

function Envoltura({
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
};

/** Un campo de una línea, grande y suave; con prefijo ($) para los montos. */
export function Entrada({
  id,
  etiqueta,
  error,
  ayuda,
  prefijo,
  className,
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

/** Un campo de varias líneas. */
export function Texto({ id, etiqueta, error, ayuda, className, ...resto }: PropsDeTexto) {
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda}>
      <textarea
        id={id}
        rows={3}
        {...atributosDeError(id, error)}
        {...resto}
        className={cn(CAJA, 'resize-none py-3', className)}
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
