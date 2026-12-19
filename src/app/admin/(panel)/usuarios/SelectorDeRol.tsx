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

const ACCION_DE: Record<Rol, AccionDeUsuario> = {
  invitado: 'darPendiente',
  caja: 'darCaja',
  encargado: 'darEncargado',
  admin: 'darAdmin',
};
const ROLES = Object.keys(ACCION_DE) as Rol[];
// En la lista de cuentas, quien todavía no tiene rol está pendiente.
const textoDeRol = (rol: Rol) => (rol === 'invitado' ? 'Pendiente' : nombreDeRol(rol));

/** El rol de la cuenta en una píldora: elegir otro lo asigna en el momento. */
export function SelectorDeRol({ rol, deshabilitado, alElegir }: Props) {
  return (
    <Select
      value={rol}
      disabled={deshabilitado}
      onValueChange={(valor) => alElegir(ACCION_DE[valor as Rol])}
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
        {ROLES.map((opcion) => (
          <SelectItem key={opcion} value={opcion} className={OPCION}>
            <Punto rol={opcion} />
            {textoDeRol(opcion)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
