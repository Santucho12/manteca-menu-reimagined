'use client';

import type { ReactNode } from 'react';
import type { useTicket } from '@/lib/vender/useMostrador';
import type { usePasos } from '@/lib/vender/usePasos';
import { Balanza } from './Balanza';
import { Cuenta } from './Cuenta';

type Props = {
  ticket: ReturnType<typeof useTicket>;
  pasos: ReturnType<typeof usePasos>;
  /** El botón del pie: Cobrar, o Revisar y guardar al editar una venta. */
  pie: ReactNode;
  /** «Con 1 más pagás menos»: solo al vender. */
  ofertas?: string[];
};

/** La cuenta con su botón y, si se está pesando algo, la balanza. Lo comparten Vender y el editor. */
export function LadoDeLaCuenta({ ticket, pasos, pie, ofertas = [] }: Props) {
  const { pesando } = pasos;
  return (
    <>
      <Cuenta
        ticket={ticket.ticket}
        cuenta={ticket.cuenta}
        cambiar={ticket.cambiar}
        sacar={ticket.sacar}
        repesar={(r) => pasos.pesar(r, ticket.ticket)}
        cambiarPrecio={ticket.cambiarPrecio}
        salieron={ticket.salieron}
        ofertas={ofertas}
        pie={pie}
      />
      {pesando ? (
        <Balanza
          key={`${pesando.forma.productoId}|${pesando.forma.presentacionId}`}
          forma={pesando.forma}
          inicial={pesando.gramos}
          cerrar={pasos.dejarDePesar}
          pesar={(gramos) => {
            ticket.pesar(pesando.forma, gramos);
            pasos.dejarDePesar();
          }}
        />
      ) : null}
    </>
  );
}
