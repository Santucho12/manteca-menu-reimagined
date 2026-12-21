'use client';

import { Minus, Plus, Scale } from 'lucide-react';
import { useState } from 'react';
import { Boton } from '@/components/bento/Botones';
import { Ventana } from '@/components/bento/Ventana';
import { conPuntosDeMiles } from '@/lib/gastos/plata';
import { formatearPesos } from '@/lib/plata';
import { cn } from '@/lib/utils';
import { gramosEscritos, pasoDePeso } from '@/lib/vender/balanza';
import { cuentaDeTicket, type ItemDelCatalogo } from '@/lib/vender/ticket';

const ATAJOS = [100, 250, 500, 1000];
const PASO = 50;
const REDONDO =
  'grid size-14 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-700 transition-all hover:bg-slate-200 active:scale-90';

type Props = {
  forma: ItemDelCatalogo;
  inicial: number;
  cerrar: () => void;
  pesar: (gramos: number) => void;
};

type PropsDeAtajos = { elegido: number | null; elegir: (gramos: number) => void };

/** Los pesos más pedidos, de un toque. */
function Atajos({ elegido, elegir }: PropsDeAtajos) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {ATAJOS.map((g) => (
        <button
          key={g}
          type="button"
          onClick={() => elegir(g)}
          className={cn(
            'h-11 rounded-full text-sm font-semibold transition-all active:scale-95',
            elegido === g
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
          )}
        >
          {g >= 1000 ? `${g / 1000} kg` : `${g} g`}
        </button>
      ))}
    </div>
  );
}

/** La balanza: el peso grande, con − y + de a 50 g, escrito o con un atajo, y lo que sale. */
export function Balanza({ forma, inicial, cerrar, pesar }: Props) {
  const [escrito, setEscrito] = useState(conPuntosDeMiles(String(inicial)));
  const gramos = gramosEscritos(escrito);
  const sale = gramos && cuentaDeTicket([{ ...forma, cantidad: 1, gramos }], {}).totalCentavos;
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
            onClick={() => setEscrito((g) => pasoDePeso(g, -PASO))}
            className={REDONDO}
          >
            <Minus size={22} aria-hidden="true" />
          </button>
          <label className="flex flex-1 items-baseline justify-center gap-1">
            <span className="sr-only">Gramos</span>
            <input
              inputMode="numeric"
              autoFocus
              placeholder="0"
              value={escrito}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setEscrito(conPuntosDeMiles(e.target.value.replace(/\D/g, '')))}
              className="w-36 bg-transparent text-center font-display text-6xl font-bold tracking-tight tabular-nums outline-none"
            />
            <span className="text-xl font-semibold text-slate-400">g</span>
          </label>
          <button
            type="button"
            aria-label="Más peso"
            onClick={() => setEscrito((g) => pasoDePeso(g, PASO))}
            className={REDONDO}
          >
            <Plus size={22} aria-hidden="true" />
          </button>
        </div>
        <Atajos elegido={gramos} elegir={(g) => setEscrito(conPuntosDeMiles(String(g)))} />
        <div className="flex items-end justify-between rounded-3xl bg-violet-50 p-5">
          <span className="text-[13px] font-medium text-violet-700">Sale</span>
          <span className="font-display text-4xl font-bold tracking-tight tabular-nums text-violet-900">
            {sale === null ? '—' : formatearPesos(sale)}
          </span>
        </div>
        <Boton
          estilo="principal"
          tamano="grande"
          ancho
          icono={Scale}
          disabled={gramos === null}
          onClick={() => gramos && pesar(gramos)}
        >
          {gramos === null ? 'Escribí el peso' : 'Sumar a la cuenta'}
        </Boton>
      </div>
    </Ventana>
  );
}
