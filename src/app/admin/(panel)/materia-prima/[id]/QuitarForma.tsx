'use client';

import { RotateCcw, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAccionDelMenu } from '@/lib/menu/useAccionDelMenu';
import { cn } from '@/lib/utils';
import { cambiarEstadoDeFormaDesdeElPanel } from '../acciones';

type Props = { id: string; nombre: string; activo: boolean };

/**
 * Quitar una forma de compra desde Editar (Santiago, 2026-11-24). Se desactiva, no se borra:
 * las compras que ya la usaron quedan como estaban, y se puede volver a usar.
 */
export function QuitarForma({ id, nombre, activo }: Props) {
  const router = useRouter();
  const { mensaje, enviando, hacer } = useAccionDelMenu();
  const alTocar = async () => {
    if (await hacer(() => cambiarEstadoDeFormaDesdeElPanel({ id, activo: !activo }))) {
      router.refresh();
    }
  };
  const Icono = activo ? Trash2 : RotateCcw;
  const texto = activo ? `Quitar ${nombre}` : `Volver a usar ${nombre}`;
  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={alTocar}
        disabled={enviando}
        aria-label={texto}
        title={activo ? 'Quitar' : 'Volver a usar'}
        className={cn(
          'grid size-10 place-items-center rounded-full text-slate-400 transition-colors disabled:opacity-50',
          activo
            ? 'hover:bg-rose-50 hover:text-rose-600'
            : 'hover:bg-emerald-50 hover:text-emerald-600',
        )}
      >
        <Icono size={16} aria-hidden="true" />
      </button>
      {mensaje ? (
        <span role="alert" className="max-w-40 text-right text-xs text-rose-600">
          {mensaje}
        </span>
      ) : null}
    </span>
  );
}
