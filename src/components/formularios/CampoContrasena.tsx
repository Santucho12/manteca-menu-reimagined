'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { atributosDeError, nombreDelBotonDeContrasena } from '@/lib/formularios/accesibilidad';
import { cn } from '@/lib/utils';
import {
  ErrorDeCampo,
  clasesDeCaja,
  clasesDeCampo,
  clasesDeEtiqueta,
  type PropsDeCampo,
} from './Campo';

const OJO =
  'absolute right-2 top-1/2 -translate-y-1/2 p-2 pointer-coarse:p-3.5 rounded-full text-slate-400 hover:text-slate-900 hover:bg-slate-200/70 transition-colors';

/**
 * Contraseña con el ojo de Plan Reminder Pro, para revisar lo escrito.
 */
export function CampoContrasena(props: Omit<PropsDeCampo, 'type' | 'icono'>) {
  const { id, etiqueta, error, variante = 'panel', className, ...resto } = props;
  const [visible, setVisible] = useState(false);
  return (
    <div className={clasesDeCaja(variante)}>
      <label htmlFor={id} className={clasesDeEtiqueta(variante)}>
        {etiqueta}
      </label>
      <div className="relative">
        <input
          {...resto}
          id={id}
          type={visible ? 'text' : 'password'}
          className={cn(clasesDeCampo(variante), 'pr-12', className)}
          {...atributosDeError(id, error)}
        />
        <button
          type="button"
          aria-label={nombreDelBotonDeContrasena(etiqueta, visible)}
          aria-pressed={visible}
          aria-controls={id}
          onClick={() => setVisible(!visible)}
          className={OJO}
        >
          {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
        </button>
      </div>
      <ErrorDeCampo id={id} error={error} variante={variante} />
    </div>
  );
}
