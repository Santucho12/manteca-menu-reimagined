import { DropdownMenu } from 'radix-ui';
import { MoreHorizontal } from 'lucide-react';
import { ETIQUETAS_DE_ACCION, type AccionDeUsuario } from '@/lib/usuarios/presentacion';
import { LISTA, OPCION } from './estilos';

type Props = {
  acciones: AccionDeUsuario[];
  deshabilitado: boolean;
  alElegir: (accion: AccionDeUsuario) => void;
};

/** Las acciones menos frecuentes de una cuenta, detrás de los tres puntitos. */
export function MenuDeAcciones({ acciones, deshabilitado, alElegir }: Props) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label="Más acciones"
        disabled={deshabilitado}
        className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-900 disabled:opacity-50 pointer-coarse:size-11"
      >
        <MoreHorizontal size={17} aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content side="bottom" align="end" sideOffset={8} className={LISTA}>
          {acciones.map((accion) => (
            <DropdownMenu.Item key={accion} className={OPCION} onSelect={() => alElegir(accion)}>
              {ETIQUETAS_DE_ACCION[accion]}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
