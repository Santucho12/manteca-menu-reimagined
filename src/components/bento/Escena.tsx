import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { BotonDeAyuda } from '@/components/panel/Ayuda';
import { AYUDAS, type ClaveDeAyuda } from '@/lib/panel/ayudas';
import { EntradaSuave } from './EntradaSuave';

type Props = {
  titulo: string;
  subtitulo?: string;
  icono: LucideIcon;
  /** Los botones de arriba a la derecha. */
  acciones?: ReactNode;
  ayuda?: ClaveDeAyuda;
  /** Lo que va arriba del título: un enlace para volver. */
  arriba?: ReactNode;
  children: ReactNode;
};

/** Una pantalla del sistema: su encabezado con el ícono del módulo y el contenido entrando suave. */
export function Escena({
  titulo,
  subtitulo,
  icono: Icono,
  acciones,
  ayuda,
  arriba,
  children,
}: Props) {
  const botonDeAyuda = ayuda ? (
    <div className="shrink-0 self-start">
      <BotonDeAyuda ayuda={AYUDAS[ayuda]} />
    </div>
  ) : null;
  return (
    <div className="space-y-7">
      <header className="space-y-4">
        {arriba}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-4 lg:flex-1">
            <span className="grid size-14 shrink-0 place-items-center rounded-[20px] bg-gradient-to-br from-slate-800 to-slate-950 text-white shadow-[0_12px_24px_-10px_rgba(15,23,42,0.6)]">
              <Icono size={24} strokeWidth={2} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 md:text-[34px]">
                {titulo}
              </h1>
              {subtitulo ? <p className="mt-0.5 text-[15px] text-slate-500">{subtitulo}</p> : null}
            </div>
            {/* Sin botones, la ayuda va al lado del título: sola en su renglón dejaba un hueco
                en el celular (pedido 206). */}
            {acciones ? null : botonDeAyuda}
          </div>
          {/* El botón de ayuda va siempre arriba a la derecha, aunque los botones bajen de renglón. */}
          {acciones ? (
            <div className="flex items-start gap-2.5">
              <div className="flex flex-1 flex-wrap items-center gap-2.5 lg:justify-end">
                {acciones}
              </div>
              {botonDeAyuda}
            </div>
          ) : null}
        </div>
      </header>
      <EntradaSuave>{children}</EntradaSuave>
    </div>
  );
}
