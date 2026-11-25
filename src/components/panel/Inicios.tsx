import { ChevronRight, Hourglass, Home, Store, Wallet, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { Escena } from '@/components/bento/Escena';
import { Grilla, IconoDeBloque } from '@/components/bento/Grilla';
import { FLOTA, type Tono } from '@/components/bento/tonos';
import { cn } from '@/lib/utils';

type Entrada = { href: string; titulo: string; texto: string; icono: LucideIcon; tono: Tono };

const DE_CAJA: Entrada[] = [
  {
    href: '/admin/vender',
    titulo: 'Vender',
    texto: 'Cargá cada venta en el mostrador, en el momento de cobrar.',
    icono: Store,
    tono: 'bien',
  },
  {
    href: '/admin/caja',
    titulo: 'Cargar el cierre de caja',
    texto: 'Al final del turno, contá la caja y cargá lo que hay.',
    icono: Wallet,
    tono: 'violeta',
  },
];

/** Una tarjeta grande que lleva a una sección. */
function Tarjeta({ href, titulo, texto, icono, tono }: Entrada) {
  return (
    <Link
      href={href}
      className={cn(
        'group flex min-w-0 flex-col gap-5 rounded-[28px] bg-white p-6 transition-all hover:-translate-y-0.5 md:col-span-3 xl:col-span-6 md:p-7',
        FLOTA,
      )}
    >
      <div className="flex items-center justify-between">
        <IconoDeBloque icono={icono} tono={tono} />
        <ChevronRight
          size={18}
          aria-hidden="true"
          className="text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500"
        />
      </div>
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight text-slate-900">{titulo}</h2>
        <p className="mt-1 text-sm text-slate-500">{texto}</p>
      </div>
    </Link>
  );
}

/** Caja entra a lo que hace acá: vender en el mostrador y cargar el cierre (pedido 89). */
export function InicioCaja({ nombre }: { nombre: string }) {
  return (
    <Escena
      titulo={`Hola, ${nombre}`}
      subtitulo="Vendé en el mostrador y, al final del turno, cargá el cierre."
      icono={Home}
    >
      <Grilla>
        {DE_CAJA.map((entrada) => (
          <Tarjeta key={entrada.href} {...entrada} />
        ))}
      </Grilla>
    </Escena>
  );
}

/** El invitado espera que un admin le dé acceso. */
export function EsperaDeAcceso() {
  return (
    <Escena titulo="Tu cuenta está en espera" icono={Hourglass}>
      <div className={cn('flex items-start gap-4 rounded-[28px] bg-white p-6 md:p-7', FLOTA)}>
        <IconoDeBloque icono={Hourglass} tono="naranja" />
        <p className="pt-2 text-sm leading-relaxed text-slate-600">
          Tu cuenta ya está creada. Un administrador tiene que darte acceso.
        </p>
      </div>
    </Escena>
  );
}
