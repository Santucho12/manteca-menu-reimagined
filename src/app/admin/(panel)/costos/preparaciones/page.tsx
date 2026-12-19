import { CookingPot, Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { BotonEnlace } from '@/components/bento/Botones';
import { Escena } from '@/components/bento/Escena';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { textoDelCostoDePreparacion } from '@/lib/costos/costoDePreparacion';
import { listarPreparaciones, type FilaDePreparacion } from '@/lib/costos/preparaciones';

export const metadata: Metadata = { title: 'Preparaciones' };

function Fila({ p }: { p: FilaDePreparacion }) {
  return (
    <li>
      <Link
        href={`/admin/costos/preparaciones/${p.id}`}
        className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] px-4 py-3 transition-colors hover:bg-slate-50"
      >
        <span className="min-w-0">
          <span className="block font-display text-sm font-bold text-slate-900">{p.nombre}</span>
          <span className="block text-[13px] text-slate-500">
            Rinde {p.rinde} {p.unidad} · {p.insumos} {p.insumos === 1 ? 'insumo' : 'insumos'}
          </span>
        </span>
        <span className="text-sm font-semibold tabular-nums text-slate-900">
          {textoDelCostoDePreparacion(p.costoPorUnidad, p.unidad)}
        </span>
      </Link>
    </li>
  );
}

export default async function Preparaciones() {
  const { datos: preparaciones } = await exigirPaginaYLeer('encargado', listarPreparaciones);
  return (
    <Escena
      titulo="Preparaciones"
      subtitulo="Recetas que van dentro de otras, como la crema pastelera. Se suman a una receta como un insumo más."
      icono={CookingPot}
      arriba={<Volver href="/admin/costos">Costos</Volver>}
      acciones={
        <BotonEnlace href="/admin/costos/preparaciones/nueva" icono={Plus}>
          Nueva preparación
        </BotonEnlace>
      }
      ayuda="costos"
    >
      <Grilla>
        <Bloque lleno titulo="Tus preparaciones" icono={CookingPot} tono="violeta">
          {preparaciones.length === 0 ? (
            <p className="rounded-[20px] bg-slate-50 px-5 py-10 text-center text-sm text-slate-500">
              Todavía no armaste ninguna.
            </p>
          ) : (
            <ul className="space-y-1">
              {preparaciones.map((p) => (
                <Fila key={p.id} p={p} />
              ))}
            </ul>
          )}
        </Bloque>
      </Grilla>
    </Escena>
  );
}
