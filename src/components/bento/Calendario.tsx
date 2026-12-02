'use client';

import { Popover } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { DayPicker } from 'react-day-picker';
import { es } from 'react-day-picker/locale';
import { aFecha, aTexto, ETIQUETAS_DEL_CALENDARIO } from '@/components/formularios/calendario';

const FLECHA =
  'grid size-9 place-items-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30';

// Las piezas del calendario con el frente bento: el día elegido en oscuro, hoy con un anillo.
const CLASES = {
  root: 'relative text-sm',
  months: 'flex flex-col',
  month: 'space-y-3',
  month_caption: 'flex h-9 items-center justify-center',
  caption_label: 'font-display text-[15px] font-bold capitalize text-slate-900',
  nav: 'absolute inset-x-0 top-0 flex h-9 items-center justify-between',
  button_previous: FLECHA,
  button_next: FLECHA,
  chevron: 'size-4 fill-current',
  month_grid: 'border-collapse',
  weekday: 'h-8 w-10 text-[11px] font-semibold uppercase text-slate-400',
  day: 'p-0.5 text-center',
  day_button:
    'size-9 rounded-full text-sm font-semibold tabular-nums text-slate-700 transition-colors hover:bg-slate-100',
  selected:
    '[&>button]:bg-slate-900 [&>button]:text-white [&>button]:shadow-[0_6px_14px_-6px_rgba(15,23,42,0.6)] [&>button]:hover:bg-slate-900',
  today: '[&>button]:ring-2 [&>button]:ring-violet-300',
  outside: 'opacity-35',
  disabled: 'opacity-25 [&>button]:pointer-events-none',
  hidden: 'invisible',
};

type Limites = { desde?: string; hasta?: string };

const fuera = ({ desde, hasta }: Limites) => [
  ...(desde ? [{ before: aFecha(desde) }] : []),
  ...(hasta ? [{ after: aFecha(hasta) }] : []),
];

type Props = Limites & {
  /** AAAA-MM-DD, o vacío si todavía no se eligió. */
  valor: string;
  alElegir: (fecha: string) => void;
  /** Cómo se ve el botón que lo abre. */
  clase: string;
  children: ReactNode;
  id?: string;
  deshabilitado?: boolean;
  /** Lo que el lector de pantalla necesita para anunciar un error. */
  atributos?: { 'aria-invalid'?: boolean; 'aria-describedby'?: string };
};

/**
 * Un calendario propio, en español, que muestra la fecha como se lee acá (21/11/2026): el del
 * navegador la muestra según su idioma (Santiago, 2026-11-21).
 */
export function Calendario({ valor, alElegir, clase, children, ...resto }: Props) {
  const { id, deshabilitado, atributos, desde, hasta } = resto;
  const [abierto, setAbierto] = useState(false);
  const elegida = valor ? aFecha(valor) : undefined;
  const elegir = (fecha?: Date) => {
    if (!fecha) return;
    setAbierto(false);
    alElegir(aTexto(fecha));
  };
  return (
    <Popover.Root open={abierto} onOpenChange={setAbierto}>
      <Popover.Trigger id={id} disabled={deshabilitado} className={clase} {...atributos}>
        {children}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={8}
          className="z-[120] rounded-[24px] bg-white p-4 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/5"
        >
          <DayPicker
            mode="single"
            selected={elegida}
            onSelect={elegir}
            defaultMonth={elegida}
            locale={es}
            weekStartsOn={1}
            disabled={fuera({ desde, hasta })}
            classNames={CLASES}
            labels={ETIQUETAS_DEL_CALENDARIO}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
