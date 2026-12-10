'use client';

import { Scale, Search } from 'lucide-react';
import { useState } from 'react';
import { FLOTA } from '@/components/bento/tonos';
import { formatearPesos } from '@/lib/plata';
import { cn } from '@/lib/utils';
import type { CategoriaParaVender, ProductoParaVender } from '@/lib/vender/catalogo';
import { tonoEnLista, type Tono } from '@/lib/vender/colores';
import { claveDe, type ItemDelCatalogo, type RenglonDelTicket } from '@/lib/vender/ticket';

type Props = {
  catalogo: CategoriaParaVender[];
  ticket: RenglonDelTicket[];
  elegir: (forma: ItemDelCatalogo) => void;
};

// Cuántas de esa forma ya van en la cuenta: se ve en una burbuja sobre el botón.
const cuantas = (ticket: RenglonDelTicket[], forma: ItemDelCatalogo) =>
  ticket.find((r) => claveDe(r) === claveDe(forma))?.cantidad ?? 0;

function Forma({
  forma,
  enCuenta,
  elegir,
  tono,
}: {
  forma: ItemDelCatalogo;
  enCuenta: number;
  elegir: () => void;
  tono: Tono;
}) {
  return (
    <button
      type="button"
      onClick={elegir}
      className={cn(
        'relative flex min-h-[60px] flex-col items-start justify-center rounded-2xl px-3.5 py-2 text-left transition-all duration-200 active:scale-[0.96]',
        enCuenta
          ? `${tono.solido} text-white shadow-lg`
          : 'bg-slate-50 text-slate-900 hover:bg-slate-100',
      )}
    >
      <span
        className={cn(
          'flex items-center gap-1 text-[12px] font-medium',
          enCuenta ? 'text-white/80' : 'text-slate-500',
        )}
      >
        {forma.gramosDeLaForma ? <Scale size={12} aria-hidden="true" /> : null}
        {forma.presentacion}
      </span>
      <span className="font-display text-[17px] font-bold tabular-nums">
        {formatearPesos(forma.precioCentavos)}
      </span>
      {enCuenta ? (
        <span className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-slate-900 text-[11px] font-bold text-white ring-2 ring-white">
          {enCuenta}
        </span>
      ) : null}
    </button>
  );
}

function Producto({
  producto,
  ticket,
  elegir,
  tono,
}: { producto: ProductoParaVender; tono: Tono } & Omit<Props, 'catalogo'>) {
  return (
    <li className={cn('space-y-3 rounded-[24px] bg-white p-4', FLOTA)}>
      <p className="flex items-center gap-2 font-display text-[17px] font-bold tracking-tight text-slate-900">
        {producto.nombre}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {producto.formas.map((forma) => (
          <Forma
            key={forma.presentacionId}
            forma={forma}
            tono={tono}
            enCuenta={cuantas(ticket, forma)}
            elegir={() => elegir(forma)}
          />
        ))}
      </div>
    </li>
  );
}

function Categorias({
  catalogo,
  elegida,
  elegir,
}: {
  catalogo: CategoriaParaVender[];
  elegida: string;
  elegir: (id: string) => void;
}) {
  return (
    // Bajan de renglón en vez de deslizarse: en el mostrador, una categoría escondida no se ve
    // (2026-11-19, pedido 209).
    <nav aria-label="Categorías" className="flex flex-wrap gap-2">
      {catalogo.map((c, i) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={c.id === elegida}
          onClick={() => elegir(c.id)}
          className={cn(
            'h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition-all active:scale-95 pointer-coarse:h-11',
            c.id === elegida
              ? `${tonoEnLista(i).solido} text-white shadow-md`
              : `${tonoEnLista(i).suave} ${tonoEnLista(i).texto} hover:brightness-95`,
          )}
        >
          {c.nombre}
        </button>
      ))}
    </nav>
  );
}

/** Los productos por categoría (o buscados): se toca una forma y va a la cuenta, o a la balanza. */
export function Catalogo({ catalogo, ticket, elegir }: Props) {
  const [categoria, setCategoria] = useState(catalogo[0]?.id ?? '');
  const [busqueda, setBusqueda] = useState('');
  const texto = busqueda.trim().toLowerCase();
  // Cada producto con el color de su categoría, también cuando se lo busca.
  const todos = catalogo.flatMap((c, i) => c.productos.map((p) => ({ p, i })));
  const productos = texto
    ? todos.filter(({ p }) => p.nombre.toLowerCase().includes(texto))
    : todos.filter(({ i }) => catalogo[i]!.id === categoria);
  return (
    <section aria-label="Productos" className="min-w-0 space-y-4">
      <label className={cn('flex h-14 items-center gap-3 rounded-full bg-white px-5', FLOTA)}>
        <Search size={18} aria-hidden="true" className="text-slate-400" />
        <input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar un producto"
          aria-label="Buscar un producto"
          className="h-full flex-1 bg-transparent text-[15px] font-medium outline-none placeholder:text-slate-400"
        />
      </label>
      {texto ? null : <Categorias catalogo={catalogo} elegida={categoria} elegir={setCategoria} />}
      <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
        {productos.map(({ p, i }) => (
          <Producto key={p.id} producto={p} tono={tonoEnLista(i)} ticket={ticket} elegir={elegir} />
        ))}
      </ul>
      {productos.length === 0 ? (
        <p className="py-12 text-center text-sm text-slate-500">No hay productos para mostrar.</p>
      ) : null}
    </section>
  );
}
