'use client';

import { CalendarDays } from 'lucide-react';
import { useRef, useState } from 'react';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import {
  PERIODOS_RAPIDOS,
  periodoDelRango,
  rangoDelPeriodo,
  type OpcionDePeriodo,
  type PeriodoRapido,
} from '@/lib/panel/periodoRapido';
import { cn } from '@/lib/utils';
import { Calendario } from './Calendario';
import { Interruptor } from './Interruptor';

type PropsDeFecha = {
  name: string;
  etiqueta: string;
  valor: string;
  /** Los días que se pueden elegir: desde no pasa de hasta, y ninguno pasa de hoy. */
  minimo?: string;
  maximo: string;
};

/** Una fecha del filtro con el calendario propio: al elegirla, vuelve a pedir la pantalla. */
export function Fecha({ name, etiqueta, valor, minimo, maximo }: PropsDeFecha) {
  const campo = useRef<HTMLInputElement>(null);
  const elegir = (fecha: string) => {
    if (!campo.current) return;
    campo.current.value = fecha;
    campo.current.form?.requestSubmit();
  };
  return (
    <>
      <input ref={campo} type="hidden" name={name} value={valor} readOnly />
      <Calendario
        valor={valor}
        alElegir={elegir}
        desde={minimo}
        hasta={maximo}
        clase="flex h-9 items-center gap-2 rounded-full px-3 pointer-coarse:h-11 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 data-[state=open]:bg-slate-100"
      >
        <CalendarDays size={15} aria-hidden="true" className="text-slate-400" />
        <span className="text-slate-400">{etiqueta}</span>
        <span className="tabular-nums">{fechaParaMostrar(valor)}</span>
      </Calendario>
    </>
  );
}

type PropsDeAtajos = {
  desde: string;
  hasta: string;
  hoy: string;
  /** Qué atajos se ofrecen: por defecto, Hoy, Semana y Mes. */
  periodos?: OpcionDePeriodo[];
};

/** Los atajos de período: tocar uno pone sus fechas y vuelve a pedir la pantalla. */
function Atajos({ desde, hasta, hoy, periodos = PERIODOS_RAPIDOS }: PropsDeAtajos) {
  const desdeRef = useRef<HTMLInputElement>(null);
  const hastaRef = useRef<HTMLInputElement>(null);
  const elegido = periodoDelRango(desde, hasta, hoy, periodos);
  const elegir = (periodo: PeriodoRapido, boton: HTMLButtonElement) => {
    const rango = rangoDelPeriodo(periodo, hoy);
    desdeRef.current!.value = rango.desde;
    hastaRef.current!.value = rango.hasta;
    boton.form?.requestSubmit();
  };
  return (
    <div role="group" aria-label="Período" className="flex flex-wrap items-center gap-0.5">
      <input ref={desdeRef} type="hidden" name="desde" value={desde} readOnly />
      <input ref={hastaRef} type="hidden" name="hasta" value={hasta} readOnly />
      {periodos.map(({ periodo, texto }) => (
        <button
          key={periodo}
          type="button"
          aria-pressed={elegido === periodo}
          onClick={(evento) => elegir(periodo, evento.currentTarget)}
          className={cn(
            'h-9 rounded-full px-4 text-sm font-semibold transition-all active:scale-95 pointer-coarse:h-11 max-sm:px-2.5 max-sm:text-[13px]',
            elegido === periodo
              ? 'bg-slate-900 text-white shadow-[0_6px_14px_-6px_rgba(15,23,42,0.6)]'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
          )}
        >
          {texto}
        </button>
      ))}
    </div>
  );
}

/**
 * Las fechas de un filtro, todo en una píldora: los atajos (Hoy, Semana, Mes) o, con
 * "Personalizado" prendido, desde y hasta a elección (Santiago, 2026-11-21).
 */
export function PildoraDePeriodo(props: PropsDeAtajos) {
  const { desde, hasta, hoy, periodos } = props;
  const [personalizado, setPersonalizado] = useState(
    () => periodoDelRango(desde, hasta, hoy, periodos) === null,
  );
  return (
    <div className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-[24px] bg-white p-1 ring-1 ring-slate-200">
      {personalizado ? (
        <>
          <Fecha name="desde" etiqueta="Desde" valor={desde} maximo={hasta} />
          <Fecha name="hasta" etiqueta="Hasta" valor={hasta} minimo={desde} maximo={hoy} />
        </>
      ) : (
        <Atajos {...props} />
      )}
      {/* En el celular Personalizado baja de renglón: la rayita quedaría sola (pedido 206). */}
      <span aria-hidden="true" className="hidden h-6 w-px bg-slate-200 sm:block" />
      <span className="px-2.5 max-sm:px-1.5 max-sm:text-[13px]">
        <Interruptor
          prendido={personalizado}
          cambiar={() => setPersonalizado((antes) => !antes)}
          texto="Personalizado"
        />
      </span>
    </div>
  );
}
