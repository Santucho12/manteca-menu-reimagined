'use client';

import { Boxes, Lightbulb, Minus, Pencil, Plus, Scale, ShoppingBag, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { FLOTA } from '@/components/bento/tonos';
import { centavosDeMonto, conPuntosDeMiles } from '@/lib/gastos/plata';
import { formatearPesos } from '@/lib/plata';
import { cn } from '@/lib/utils';
import type { Cuenta as LaCuenta } from '@/lib/vender/cuenta';
import { claveDe, subtotalDelRenglon, type RenglonDelTicket } from '@/lib/vender/ticket';
import { LoQueSalio } from './LoQueSalio';

type Acciones = {
  cambiar: (clave: string, cambio: 1 | -1) => void;
  sacar: (clave: string) => void;
  repesar: (renglon: RenglonDelTicket) => void;
  cambiarPrecio: (clave: string, centavos: number | undefined) => void;
};

// Un precio distinto al del menú (promo, Pedidos Ya): se escribe en pesos y se marca en el renglón.
function PrecioAMano({
  renglon,
  cambiar,
}: {
  renglon: RenglonDelTicket;
  cambiar: (c: number | undefined) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [escrito, setEscrito] = useState('');
  const usar = (centavos: number | undefined) => {
    cambiar(centavos);
    setAbierto(false);
  };
  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[12px] font-semibold text-slate-500 hover:bg-violet-50 hover:text-violet-700"
      >
        <Pencil size={11} aria-hidden="true" />
        {renglon.precioEspecial
          ? `A mano ${formatearPesos(renglon.precioEspecial)}`
          : 'Cambiar precio'}
      </button>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <input
        aria-label={`Precio a mano de ${renglon.nombre}`}
        inputMode="decimal"
        autoFocus
        placeholder={formatearPesos(renglon.precioCentavos)}
        value={escrito}
        onChange={(e) => setEscrito(conPuntosDeMiles(e.target.value))}
        className="h-9 w-28 rounded-full bg-slate-100 px-3 text-[13px] font-semibold outline-none focus:ring-2 focus:ring-slate-900"
      />
      <button
        type="button"
        onClick={() => usar(centavosDeMonto(escrito))}
        className="h-9 rounded-full bg-slate-900 px-3 text-[12px] font-semibold text-white"
      >
        Usar
      </button>
      {renglon.precioEspecial ? (
        <button
          type="button"
          onClick={() => usar(undefined)}
          className="h-9 rounded-full px-3 text-[12px] font-semibold text-slate-500 hover:bg-slate-100"
        >
          Volver al del menú
        </button>
      ) : null}
    </span>
  );
}

function Cantidad({ renglon, acciones }: { renglon: RenglonDelTicket; acciones: Acciones }) {
  const clave = claveDe(renglon);
  if (renglon.gramos) {
    return (
      <button
        type="button"
        onClick={() => acciones.repesar(renglon)}
        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-slate-100 px-3 text-[13px] font-semibold hover:bg-slate-200"
      >
        <Scale size={14} aria-hidden="true" /> {renglon.gramos} g
      </button>
    );
  }
  const boton =
    'grid size-8 place-items-center rounded-full text-slate-600 transition-all hover:bg-white active:scale-90';
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 p-0.5">
      <button
        type="button"
        aria-label={`Uno menos de ${renglon.nombre}`}
        onClick={() => acciones.cambiar(clave, -1)}
        className={boton}
      >
        <Minus size={14} aria-hidden="true" />
      </button>
      <span className="w-7 text-center font-display text-[15px] font-bold tabular-nums">
        {renglon.cantidad}
      </span>
      <button
        type="button"
        aria-label={`Uno más de ${renglon.nombre}`}
        onClick={() => acciones.cambiar(clave, 1)}
        className={boton}
      >
        <Plus size={14} aria-hidden="true" />
      </button>
    </span>
  );
}

function Renglon({
  renglon,
  subtotal,
  acciones,
}: {
  renglon: RenglonDelTicket;
  subtotal: number | null;
  acciones: Acciones;
}) {
  return (
    <li className="space-y-1.5 py-2.5">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-[15px] font-semibold text-slate-900">
          {renglon.nombre}{' '}
          <span className="font-normal text-slate-500">· {renglon.presentacion}</span>
        </p>
        <span className="shrink-0 font-display text-[15px] font-bold tabular-nums">
          {subtotal === null ? (
            <span className="text-[12px] font-semibold text-emerald-600">por cantidad</span>
          ) : (
            formatearPesos(subtotal)
          )}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Cantidad renglon={renglon} acciones={acciones} />
        <span className="flex items-center gap-1">
          <PrecioAMano
            renglon={renglon}
            cambiar={(c) => acciones.cambiarPrecio(claveDe(renglon), c)}
          />
          <button
            type="button"
            aria-label={`Sacar ${renglon.nombre}`}
            onClick={() => acciones.sacar(claveDe(renglon))}
            className="grid size-7 place-items-center rounded-full text-rose-500 hover:bg-rose-50"
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </span>
      </div>
    </li>
  );
}

type Props = Acciones & {
  ticket: RenglonDelTicket[];
  cuenta: LaCuenta;
  salieron: string[];
  ofertas: string[];
  pie: ReactNode;
};

/** Lo que conviene completar: se le puede ofrecer al cliente antes de cobrar (pedido 239). */
const Oferta = ({ texto }: { texto: string }) => (
  <p className="mx-6 mb-3 flex items-start gap-2.5 rounded-2xl bg-amber-50 p-3.5 text-[13px] font-semibold text-amber-800">
    <Lightbulb size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
    {texto}
  </p>
);

/** La cuenta del cliente: los renglones, la docena variada, el total grande y el botón del pie. */
export function Cuenta({ ticket, cuenta, salieron, ofertas, pie, ...acciones }: Props) {
  return (
    <aside
      aria-label="La cuenta"
      className={cn(
        'flex flex-col rounded-[28px] bg-white lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)]',
        FLOTA,
      )}
    >
      <header className="flex items-center gap-3 px-6 pb-1 pt-5">
        <span className="grid size-10 place-items-center rounded-full bg-violet-50 text-violet-600">
          <ShoppingBag size={18} aria-hidden="true" />
        </span>
        <h2 className="font-display text-lg font-bold">La cuenta</h2>
        <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
          {ticket.length}
        </span>
      </header>
      {ticket.length === 0 ? (
        <p className="px-6 py-14 text-center text-sm text-slate-500">
          Tocá un producto para sumarlo.
        </p>
      ) : (
        <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto px-6">
          {ticket.map((r) => (
            <Renglon
              key={claveDe(r)}
              renglon={r}
              subtotal={subtotalDelRenglon(r, cuenta)}
              acciones={acciones}
            />
          ))}
        </ul>
      )}
      {cuenta.variadas.map((v) => (
        <div
          key={v.categoriaId}
          className="mx-6 mb-3 flex items-start gap-2.5 rounded-2xl bg-emerald-50 p-3.5 text-[13px] text-emerald-800"
        >
          <Boxes size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span className="flex-1">
            <strong>Precio por cantidad.</strong> {v.desglose} · ahorra{' '}
            {formatearPesos(v.antesCentavos - v.ahoraCentavos)}
          </span>
          <span className="font-bold tabular-nums">{formatearPesos(v.ahoraCentavos)}</span>
        </div>
      ))}
      {ofertas.map((texto) => (
        <Oferta key={texto} texto={texto} />
      ))}
      <footer className="space-y-3 p-6 pt-3">
        <LoQueSalio nombres={salieron} />
        <div className="flex items-end justify-between">
          <span className="text-[13px] font-medium text-slate-500">Total</span>
          <span className="font-display text-[44px] font-bold leading-none tracking-tight tabular-nums">
            {formatearPesos(cuenta.totalCentavos)}
          </span>
        </div>
        {pie}
      </footer>
    </aside>
  );
}
