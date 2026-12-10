import { Chip } from '@/components/bento/Pildoras';
import { TONOS } from '@/components/bento/tonos';
import { tonoDeEstadoDeCuenta, tonoDeRol } from '@/lib/panel/tonosDeLaRegla';
import {
  accionesDisponibles,
  estadoDeCuenta,
  type FilaDeUsuario,
} from '@/lib/usuarios/presentacion';
import { cn } from '@/lib/utils';
import { AccionesDeUsuario } from './AccionesDeUsuario';

const TARJETA =
  'flex flex-col gap-4 rounded-[24px] bg-white p-5 ring-1 ring-slate-200/80 transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-22px_rgba(15,23,42,0.35)]';

export function TarjetaDeUsuario({ fila, yo }: { fila: FilaDeUsuario; yo: string }) {
  const cuenta = { id: fila.id, nombre: fila.nombre, email: fila.email };
  const estado = estadoDeCuenta(fila);
  const tono = tonoDeEstadoDeCuenta(estado);
  // La inicial lleva el color del rol; la etiqueta, el del estado: los dos se leen de un vistazo.
  const deRol = TONOS[tonoDeRol(fila.rol)];
  return (
    <li className={TARJETA}>
      {/* En el celular el estado va debajo del email: a su lado lo partía en dos (pedido 218). */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3.5 gap-y-2 sm:flex">
        <span
          aria-hidden="true"
          className={cn(
            'grid size-12 shrink-0 place-items-center rounded-2xl font-display text-[15px] font-bold uppercase',
            deRol.suave,
            deRol.texto,
          )}
        >
          {fila.nombre.charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="font-display text-base font-bold tracking-tight text-slate-900">
              {fila.nombre}
            </p>
            {fila.id === yo ? (
              <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white">
                Vos
              </span>
            ) : null}
          </div>
          {/* Un email no tiene espacios: se parte donde haga falta para leerse entero. */}
          <p className="wrap-anywhere text-[13px] text-slate-500">{fila.email}</p>
        </div>
        <span className="max-sm:col-start-2">
          <Chip tono={tono}>{estado}</Chip>
        </span>
      </div>
      <div className="mt-auto border-t border-slate-100 pt-4">
        <AccionesDeUsuario
          cuenta={cuenta}
          rol={fila.rol}
          acciones={accionesDisponibles(fila, yo)}
        />
      </div>
    </li>
  );
}
