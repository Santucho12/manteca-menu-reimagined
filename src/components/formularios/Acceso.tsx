import { Loader2, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

type PropsDelTitulo = {
  inicio: string;
  resaltado: string;
  subtitulo: string;
};

/** El titulo de la tarjeta de ingreso, con la ultima palabra en el color de marca. */
export function TituloDeAcceso({ inicio, resaltado, subtitulo }: PropsDelTitulo) {
  return (
    <div className="mb-6">
      <h1 className="font-display text-[28px] font-bold leading-tight tracking-tight text-slate-900">
        {inicio} <span className="text-primary">{resaltado}</span>
      </h1>
      <p className="mt-1.5 text-sm text-slate-500">{subtitulo}</p>
    </div>
  );
}

/** El boton principal del ingreso: la pildora dorada de Manteca, con letra oscura. */
export function BotonDeAcceso({ enviando, children }: { enviando: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={enviando}
      className="flex h-12 w-full items-center justify-center gap-3 rounded-full bg-primary text-[15px] font-semibold text-primary-foreground shadow-lg shadow-primary/40 transition-all duration-200 hover:brightness-105 active:scale-[0.97] disabled:opacity-45"
    >
      {enviando ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

type PropsDelSecundario = { href: string; texto: string; icono: LucideIcon };

/** El boton secundario de la tarjeta: lleva entre el ingreso y el registro. */
export function BotonSecundarioDeAcceso({ href, texto, icono: Icono }: PropsDelSecundario) {
  return (
    <Link
      href={href}
      className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-[15px] font-semibold text-slate-800 ring-1 ring-slate-200 transition-all hover:shadow-md hover:ring-slate-300"
    >
      <Icono size={16} aria-hidden className="text-primary" />
      {texto}
    </Link>
  );
}
