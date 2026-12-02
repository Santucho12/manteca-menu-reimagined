import { ShieldCheck } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Rol } from '@/lib/acceso/estados';
import { nombreDeRol, type AccionDeUsuario } from '@/lib/usuarios/presentacion';
import { TONOS } from '@/components/bento/tonos';
import { tonoDeRol } from '@/lib/panel/tonosDeLaRegla';
import { cn } from '@/lib/utils';
import { DISPARADOR_DE_ROL, LISTA, OPCION } from './estilos';

// Cada opción con el punto del color de su rol, el mismo que tiñe la píldora.
function Punto({ rol }: { rol: Rol }) {
  return (
    <span
      aria-hidden="true"
      className={cn('mr-2 inline-block size-2 rounded-full', TONOS[tonoDeRol(rol)].punto)}
    />
  );
}

type Props = {
  rol: Rol;
  deshabilitado: boolean;
  alElegir: (accion: AccionDeUsuario) => void;
};

// Solo Caja y Admin se asignan desde la pantalla; el encargado existe pero no se elige.
const ACCION_DE: Record<string, AccionDeUsuario> = {
  invitado: 'darPendiente',
  caja: 'darCaja',
  admin: 'darAdmin',
};

/** El rol de la cuenta en una píldora: elegir otro lo asigna en el momento. */
export function SelectorDeRol({ rol, deshabilitado, alElegir }: Props) {
  return (
    <Select
      value={rol}
      disabled={deshabilitado}
      onValueChange={(valor) => alElegir(ACCION_DE[valor]!)}
    >
      <SelectTrigger
        aria-label="Rol"
        className={cn(
          DISPARADOR_DE_ROL,
          TONOS[tonoDeRol(rol)].suave,
          TONOS[tonoDeRol(rol)].texto,
          // El ancho justo para que «Pendiente» entre entero (si no, se corta con puntos).
          'w-44 justify-between',
        )}
      >
        <ShieldCheck size={15} className="shrink-0 opacity-70" aria-hidden="true" />
        <SelectValue placeholder="Elegí un rol" />
      </SelectTrigger>
      <SelectContent align="start" sideOffset={8} className={LISTA}>
        {rol === 'encargado' ? (
          <SelectItem value="encargado" disabled className={OPCION}>
            <Punto rol="encargado" />
            {nombreDeRol('encargado')}
          </SelectItem>
        ) : null}
        <SelectItem value="invitado" className={OPCION}>
          <Punto rol="invitado" />
          Pendiente
        </SelectItem>
        <SelectItem value="caja" className={OPCION}>
          <Punto rol="caja" />
          Caja
        </SelectItem>
        <SelectItem value="admin" className={OPCION}>
          <Punto rol="admin" />
          Admin
        </SelectItem>
      </SelectContent>
    </Select>
  );
}
