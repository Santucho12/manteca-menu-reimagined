import { colorDePersona } from '@/lib/panel/coloresDelSistema';
import { cn } from '@/lib/utils';

/** La inicial del proveedor, siempre del mismo color: se lo reconoce de un vistazo. */
export function InicialDelProveedor({ nombre, apagada }: { nombre: string; apagada?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-lg border font-display text-sm font-bold uppercase',
        apagada ? 'border-slate-200 bg-slate-100 text-slate-400' : colorDePersona(nombre),
      )}
    >
      {nombre.trim().slice(0, 1) || '?'}
    </span>
  );
}
