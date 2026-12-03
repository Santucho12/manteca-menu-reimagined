import { ChevronRight, Lock, Plus } from 'lucide-react';
import { Boton } from '@/components/bento/Botones';
import { Chip } from '@/components/bento/Pildoras';
import type { FilaDeCategoria as Categoria } from '@/lib/gastos/consultas';
import { gruposDeCategorias } from '@/lib/gastos/gruposDeCategorias';
import { colorDePersona } from '@/lib/panel/coloresDelSistema';
import { cn } from '@/lib/utils';

type Elegir = (id: string) => void;

function Marcas({ categoria }: { categoria: Categoria }) {
  const sinMarcas = categoria.activo && !categoria.pide_proveedor;
  return (
    <span className="mt-1 flex min-h-5 flex-wrap items-center gap-1.5">
      {categoria.activo ? null : <Chip>Desactivada</Chip>}
      {categoria.pide_proveedor ? <Chip tono="violeta">Pide proveedor</Chip> : null}
      {sinMarcas ? <span className="text-[11px] text-slate-400">Sin marcas</span> : null}
    </span>
  );
}

/** La inicial distingue de un vistazo; una desactivada va en gris. */
function Inicial({ categoria }: { categoria: Categoria }) {
  const color = categoria.activo
    ? colorDePersona(categoria.nombre)
    : 'bg-slate-100 text-slate-500 border-slate-200';
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-xl border font-display text-base font-bold uppercase',
        color,
      )}
    >
      {categoria.nombre.slice(0, 1)}
    </span>
  );
}

function Tarjeta({ categoria, elegir }: { categoria: Categoria; elegir: Elegir }) {
  return (
    <li>
      <button
        type="button"
        aria-label={`Editar ${categoria.nombre}`}
        onClick={() => elegir(categoria.id)}
        className={cn(
          'group flex h-full w-full items-center gap-3 rounded-2xl border border-slate-200 p-3 text-left shadow-card transition-all hover:-translate-y-0.5 hover:border-slate-300',
          categoria.activo ? 'bg-white' : 'bg-slate-50',
        )}
      >
        <Inicial categoria={categoria} />
        <span className="min-w-0 flex-1">
          <span className="block wrap-break-word text-sm font-semibold text-slate-900">
            {categoria.nombre}
          </span>
          <Marcas categoria={categoria} />
        </span>
        <ChevronRight
          size={16}
          aria-hidden="true"
          className="shrink-0 text-slate-300 transition-colors group-hover:text-slate-900"
        />
      </button>
    </li>
  );
}

type PropsDeTarjetas = { nombre: string; categorias: Categoria[]; elegir: Elegir };

function Tarjetas({ nombre, categorias, elegir }: PropsDeTarjetas) {
  return (
    <ul aria-label={nombre} className="grid gap-2.5 sm:grid-cols-2">
      {categorias.map((categoria) => (
        <Tarjeta key={categoria.id} categoria={categoria} elegir={elegir} />
      ))}
    </ul>
  );
}

/** Las del sistema se ven para saber que están, pero no se tocan. */
function DelSistema({ categorias }: { categorias: Categoria[] }) {
  return (
    <ul aria-label="Categorías del sistema" className="border-t border-slate-100 pt-4">
      {categorias.map((categoria) => (
        <li key={categoria.id} className="flex items-center gap-2.5 px-1 text-sm text-slate-500">
          <Lock size={15} aria-hidden="true" />
          <span className="min-w-0 flex-1 wrap-break-word font-semibold">{categoria.nombre}</span>
          <Chip>Del sistema</Chip>
        </li>
      ))}
    </ul>
  );
}

type PropsDeLista = { categorias: Categoria[]; elegir: Elegir; nueva: () => void };

export function ListaDeCategorias({ categorias, elegir, nueva }: PropsDeLista) {
  const { activas, desactivadas, delSistema } = gruposDeCategorias(categorias);
  return (
    <div className="space-y-5">
      <Boton estilo="oscuro" icono={Plus} ancho onClick={nueva}>
        Nueva categoría
      </Boton>
      <Tarjetas nombre="Categorías" categorias={activas} elegir={elegir} />
      {desactivadas.length > 0 ? (
        <section className="space-y-2.5">
          <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Desactivadas
          </h3>
          <Tarjetas nombre="Categorías desactivadas" categorias={desactivadas} elegir={elegir} />
        </section>
      ) : null}
      <DelSistema categorias={delSistema} />
    </div>
  );
}
