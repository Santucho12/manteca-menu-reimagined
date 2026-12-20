import Image from 'next/image';
import type { ReactNode } from 'react';

/** El botón píldora de la carta, para la acción de estas pantallas. */
export const BOTON_DE_MANTECA =
  'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-accent px-8 py-3.5 text-xs font-semibold tracking-[0.15em] text-accent-foreground uppercase transition-transform active:scale-95';

type Props = { titulo: string; texto: string; children: ReactNode };

/**
 * Lo que no existe o se rompió, con la cara de la carta: es lo que ve quien llega de afuera.
 * Va sola, sin la portada ni el menú, porque puede dibujarse sin el layout (pedido 238).
 */
export function PantallaDeManteca({ titulo, texto, children }: Props) {
  return (
    <main className="alto-de-pantalla bg-background flex items-center justify-center px-6 py-16">
      <div className="mx-auto max-w-sm text-center">
        <Image
          src="/menu/logo-oscuro.png"
          alt="Manteca"
          width={480}
          height={160}
          className="mx-auto mb-10 h-auto w-[180px]"
          priority
        />
        {/* Sin Manic: no trae tildes y «página» salía «pagina». */}
        <h1 className="mb-3 text-2xl leading-snug font-semibold tracking-tight">{titulo}</h1>
        <div className="divisor-de-seccion mb-5" />
        <p className="text-muted-foreground mb-9 text-sm leading-relaxed">{texto}</p>
        {children}
      </div>
    </main>
  );
}
