import { Loader2 } from 'lucide-react';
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
    <div className="mb-[22px]">
      <h1 className="font-display text-[28px] font-bold leading-tight tracking-tight text-slate-900">
        {inicio} <span className="text-primary">{resaltado}</span>
      </h1>
      <p className="mt-1.5 text-sm text-slate-500">{subtitulo}</p>
    </div>
  );
}

/** El boton principal del acceso: la pildora dorada de Manteca, con letra oscura. */
export function BotonDeAcceso({ enviando, children }: { enviando: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={enviando}
      className="flex h-[52px] w-full items-center justify-center gap-3 rounded-full bg-primary text-[15px] font-semibold text-primary-foreground shadow-[0_10px_20px_-10px_var(--sombra-del-boton)] transition-all duration-200 hover:brightness-105 active:scale-[0.97] disabled:opacity-45"
    >
      {enviando ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

/** La pildora blanca de abajo del boton principal: la accion secundaria de la tarjeta. */
export const PILDORA_SECUNDARIA =
  'flex h-[50px] w-full items-center justify-center rounded-full border-[1.5px] border-slate-200 bg-white text-[15px] font-semibold text-slate-900 transition-colors hover:border-slate-300 hover:bg-slate-50';

/** Lleva entre el ingreso y el registro. */
export function BotonSecundarioDeAcceso({ href, texto }: { href: string; texto: string }) {
  return (
    <Link href={href} className={`mt-[22px] ${PILDORA_SECUNDARIA}`}>
      {texto}
    </Link>
  );
}
