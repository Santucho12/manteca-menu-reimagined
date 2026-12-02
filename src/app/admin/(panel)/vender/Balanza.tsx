'use client';

import { Minus, Plus, Scale } from 'lucide-react';
import { useState } from 'react';
import { Boton } from '@/components/bento/Botones';
import { Ventana } from '@/components/bento/Ventana';
import { conPuntosDeMiles } from '@/lib/gastos/plata';
import { formatearPesos } from '@/lib/plata';
import { cn } from '@/lib/utils';
import { cuentaDeTicket, type ItemDelCatalogo } from '@/lib/vender/ticket';

const ATAJOS = [100, 250, 500, 1000];
const PASO = 50;
const entre = (g: number) => Math.min(99999, Math.max(1, g));
const REDONDO =
  'grid size-14 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-700 transition-all hover:bg-slate-200 active:scale-90';

type Props = {
  forma: ItemDelCatalogo;
  inicial: number;
  cerrar: () => void;
  pesar: (gramos: number) => void;
};

/** La balanza: el peso grande, con − y + de a 50 g, escrito o con un atajo, y lo que sale. */
export function Balanza({ forma, inicial, cerrar, pesar }: Props) {
  const [gramos, setGramos] = useState(inicial);
  const sale = cuentaDeTicket([{ ...forma, cantidad: 1, gramos }], {}).totalCentavos;
  return (
    <Ventana
      abierta
      cerrar={cerrar}
      titulo={forma.nombre}
      nota={forma.presentacion}
      icono={Scale}
      tono="violeta"
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            aria-label="Menos peso"
            onClick={() => setGramos((g) => entre(g - PASO))}
            className={REDONDO}
          >
            <Minus size={22} aria-hidden="true" />
          </button>
          <label className="flex flex-1 items-baseline justify-center gap-1">
            <span className="sr-only">Gramos</span>
            <input
              inputMode="numeric"
              autoFocus
              value={conPuntosDeMiles(String(gramos))}
              onChange={(e) => setGramos(entre(Number(e.target.value.replace(/\D/g, '')) || 1))}
              className="w-36 bg-transparent text-center font-display text-6xl font-bold tracking-tight tabular-nums outline-none"
            />
            <span className="text-xl font-semibold text-slate-400">g</span>
          </label>
          <button
            type="button"
            aria-label="Más peso"
            onClick={() => setGramos((g) => entre(g + PASO))}
            className={REDONDO}
          >
            <Plus size={22} aria-hidden="true" />
          </button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {ATAJOS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGramos(g)}
              className={cn(
                'h-11 rounded-full text-sm font-semibold transition-all active:scale-95',
                gramos === g
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
              )}
            >
              {g >= 1000 ? `${g / 1000} kg` : `${g} g`}
            </button>
          ))}
        </div>
        <div className="flex items-end justify-between rounded-3xl bg-violet-50 p-5">
          <span className="text-[13px] font-medium text-violet-700">Sale</span>
          <span className="font-display text-4xl font-bold tracking-tight tabular-nums text-violet-900">
            {formatearPesos(sale)}
          </span>
        </div>
        <Boton estilo="principal" tamano="grande" ancho icono={Scale} onClick={() => pesar(gramos)}>
          Sumar a la cuenta
        </Boton>
      </div>
    </Ventana>
  );
}
