'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import {
  atributosDeError,
  idDelError,
  nombreDelBotonDeContrasena,
} from '@/lib/formularios/accesibilidad';

type Props = ComponentProps<'input'> & { id: string; etiqueta: string; error?: string };

/** Una contraseña con el botón para verla u ocultarla, con el mismo aspecto que los demás campos. */
export function Contrasena({ id, etiqueta, error, ...resto }: Props) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-semibold text-slate-600">
        {etiqueta}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          {...atributosDeError(id, error)}
          {...resto}
          className="h-12 w-full rounded-2xl bg-slate-50 pl-4 pr-12 text-[15px] font-medium text-slate-900 outline-none ring-1 ring-transparent transition-all hover:bg-slate-100 focus:bg-white focus:ring-2 focus:ring-slate-900 aria-[invalid=true]:bg-rose-50 aria-[invalid=true]:ring-rose-300"
        />
        <button
          type="button"
          aria-label={nombreDelBotonDeContrasena(etiqueta, visible)}
          onClick={() => setVisible((v) => !v)}
          className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-700 pointer-coarse:right-0.5 pointer-coarse:size-11"
        >
          {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
        </button>
      </div>
      {error ? (
        <p id={idDelError(id)} className="text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
