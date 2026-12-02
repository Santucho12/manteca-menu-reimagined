import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { CAMPO, ETIQUETA } from '@/components/panel/estilos';
import { atributosDeError, idDelError } from '@/lib/formularios/accesibilidad';
import { cn } from '@/lib/utils';

export type VarianteDeCampo = 'panel' | 'ingreso';

export type PropsDeCampo = ComponentProps<'input'> & {
  id: string;
  etiqueta: string;
  error?: string;
  icono?: LucideIcon;
  variante?: VarianteDeCampo;
  /** El color del ícono y del foco: el de marca, o gris donde no va el dorado (Ventas). */
  tono?: 'marca' | 'gris';
};

// En el acceso, la etiqueta va montada sobre el borde del campo (pedido 177).
const ETIQUETA_DE_INGRESO =
  'absolute left-3 -top-2 z-10 bg-white px-1.5 text-xs font-semibold leading-4 text-slate-500 transition-colors group-focus-within:text-[#8c7322]';
const CAMPO_DE_INGRESO =
  'w-full h-[54px] rounded-[14px] border-[1.5px] border-slate-200 bg-white px-[18px] text-[15px] text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:border-primary transition-colors outline-hidden aria-[invalid=true]:border-rose-400';

export const clasesDeEtiqueta = (variante: VarianteDeCampo) =>
  variante === 'ingreso' ? ETIQUETA_DE_INGRESO : ETIQUETA;
export const clasesDeCampo = (variante: VarianteDeCampo) =>
  variante === 'ingreso' ? CAMPO_DE_INGRESO : CAMPO;
/** La caja de la etiqueta, el campo y su error. */
export const clasesDeCaja = (variante: VarianteDeCampo) =>
  variante === 'ingreso' ? 'group relative' : 'space-y-2';

/** El mensaje de error debajo de un campo, el que el lector de pantalla lee como su descripcion. */
export function ErrorDeCampo({
  id,
  error,
  variante = 'panel',
}: Pick<PropsDeCampo, 'id' | 'error' | 'variante'>) {
  if (!error) return null;
  return (
    <p
      id={idDelError(id)}
      className={cn('text-xs text-rose-600 font-medium', variante === 'ingreso' && 'mt-2 px-1')}
    >
      {error}
    </p>
  );
}

/** Un campo con su etiqueta y, si hace falta, su error. */
export function Campo({
  id,
  etiqueta,
  error,
  icono: Icono,
  variante = 'panel',
  tono = 'marca',
  className,
  ...props
}: PropsDeCampo) {
  const gris = tono === 'gris';
  return (
    <div className={clasesDeCaja(variante)}>
      <label htmlFor={id} className={clasesDeEtiqueta(variante)}>
        {etiqueta}
      </label>
      <div className="relative">
        {Icono ? (
          <Icono
            size={16}
            strokeWidth={2}
            aria-hidden
            className={cn(
              'absolute left-4 top-1/2 -translate-y-1/2',
              gris ? 'text-muted-foreground' : 'text-primary',
            )}
          />
        ) : null}
        <input
          {...props}
          id={id}
          className={cn(
            clasesDeCampo(variante),
            gris && 'focus:border-slate-400 focus:ring-slate-400/15',
            className,
          )}
          {...atributosDeError(id, error)}
        />
      </div>
      <ErrorDeCampo id={id} error={error} variante={variante} />
    </div>
  );
}
