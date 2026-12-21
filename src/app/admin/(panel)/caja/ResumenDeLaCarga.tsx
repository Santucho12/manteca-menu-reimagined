'use client';

import { ArrowDownLeft, ArrowUpRight, Lock, Save, Wallet, type LucideIcon } from 'lucide-react';
import { useWatch, type Control } from 'react-hook-form';
import { Boton } from '@/components/bento/Botones';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { Pregunta } from '@/components/bento/Pregunta';
import { FLOTA } from '@/components/bento/tonos';
import type { DatosDeCierre } from '@/lib/caja/esquemas';
import { contadoAlCargar } from '@/lib/caja/vistaDelCierre';
import { formatearPesos } from '@/lib/plata';
import { cn } from '@/lib/utils';

function Linea({
  icono: Icono,
  texto,
  valor,
  color,
}: {
  icono: LucideIcon;
  texto: string;
  valor: number;
  color: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <span className="flex items-center gap-2.5 text-[14px] text-slate-600">
        <span className={cn('grid size-8 place-items-center rounded-full', color)}>
          <Icono size={15} aria-hidden="true" />
        </span>
        {texto}
      </span>
      <span className="font-display text-lg font-bold tabular-nums">{formatearPesos(valor)}</span>
    </div>
  );
}

type Props = {
  control: Control<DatosDeCierre>;
  enviando: boolean;
  mensaje: string | null;
  texto: string;
  /** Falta para la hora de cerrar la noche: se pregunta antes de guardar. */
  aviso: string | null;
  alConfirmar: () => void;
  alVolver: () => void;
};

// El botón, o la pregunta si todavía no es la hora de cerrar la noche.
function Guardar({ enviando, texto, aviso, alConfirmar, alVolver }: Omit<Props, 'control'>) {
  if (aviso) {
    return (
      <Pregunta
        titulo={aviso}
        lista={['Con la noche cerrada no se vende hasta mañana.']}
        pie="¿Cerrás la caja de hoy?"
        enviando={enviando}
        alConfirmar={alConfirmar}
        alVolver={alVolver}
      />
    );
  }
  return (
    <Boton type="submit" estilo="principal" tamano="grande" ancho icono={Save} disabled={enviando}>
      {enviando ? 'Guardando...' : texto}
    </Boton>
  );
}

/** A la derecha (lo fijo es su columna, en Carga): lo que se lleva contado (solo lo escrito, a ciegas) y el botón para guardar. */
export function ResumenDeLaCarga({ control, ...guardar }: Props) {
  const datos = useWatch({ control }) as DatosDeCierre;
  const { mediosCentavos, salidasCentavos, entradasCentavos, quedaCentavos } =
    contadoAlCargar(datos);
  return (
    <aside
      aria-label="Lo que llevás contado"
      className={cn('space-y-5 rounded-[28px] bg-white p-6 md:p-7', FLOTA)}
    >
      <div>
        <p className="text-[13px] font-medium text-slate-500">Contado en la caja</p>
        <p className="mt-1 font-display text-[44px] font-bold leading-none tracking-tight tabular-nums">
          {formatearPesos(mediosCentavos)}
        </p>
        <p className="mt-2 text-[13px] text-slate-500">
          Solo lo que escribiste: lo del sistema se ve al guardar.
        </p>
      </div>
      <div className="divide-y divide-slate-100">
        <Linea
          icono={Wallet}
          texto="En los medios"
          valor={mediosCentavos}
          color="bg-violet-50 text-violet-600"
        />
        {entradasCentavos > 0 ? (
          <Linea
            icono={ArrowDownLeft}
            texto="Entró a la caja"
            valor={entradasCentavos}
            color="bg-emerald-50 text-emerald-600"
          />
        ) : null}
        <Linea
          icono={ArrowUpRight}
          texto="Salió de la caja"
          valor={salidasCentavos}
          color="bg-rose-50 text-rose-600"
        />
        <Linea
          icono={Lock}
          texto="Queda para el turno siguiente"
          valor={quedaCentavos}
          color="bg-slate-100 text-slate-600"
        />
      </div>
      <ErrorDeEnvio mensaje={guardar.mensaje} />
      <Guardar {...guardar} />
    </aside>
  );
}
