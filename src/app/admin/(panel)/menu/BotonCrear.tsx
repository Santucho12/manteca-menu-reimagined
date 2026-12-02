'use client';

import { ChevronDown, Cookie, Plus, Tags, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { DropdownMenu } from 'radix-ui';

const OPCIONES: { href: string; titulo: string; detalle: string; Icono: LucideIcon }[] = [
  {
    href: '/admin/menu/productos/nuevo',
    titulo: 'Producto',
    detalle: 'Con sus precios, en una categoría',
    Icono: Cookie,
  },
  {
    href: '/admin/menu/categorias/nueva',
    titulo: 'Categoría',
    detalle: 'Para agrupar productos y cómo se venden',
    Icono: Tags,
  },
];

const BOTON =
  'inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-emerald-600 px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(5,150,105,0.7)] transition-all hover:bg-emerald-500 active:scale-[0.97] data-[state=open]:bg-emerald-700';
const LISTA =
  'z-50 min-w-64 rounded-[24px] bg-white p-2 shadow-[0_30px_60px_-20px_rgba(15,23,42,0.3)] ring-1 ring-slate-900/5';
const OPCION =
  'flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 outline-hidden data-[highlighted]:bg-slate-100';

/** Un solo botón para crear: al tocarlo se elige si es un producto o una categoría. */
export function BotonCrear() {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className={BOTON}>
        <Plus size={17} strokeWidth={2.2} aria-hidden="true" /> Crear
        <ChevronDown size={15} aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content side="bottom" align="start" sideOffset={8} className={LISTA}>
          {OPCIONES.map(({ href, titulo, detalle, Icono }) => (
            <DropdownMenu.Item key={href} asChild className={OPCION}>
              <Link href={href}>
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700">
                  <Icono size={18} aria-hidden="true" />
                </span>
                <span className="flex flex-col">
                  <span className="text-sm font-semibold text-slate-900">{titulo}</span>
                  <span className="text-xs text-slate-500">{detalle}</span>
                </span>
              </Link>
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
