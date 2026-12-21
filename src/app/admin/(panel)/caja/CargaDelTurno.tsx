'use client';

import { UserRound } from 'lucide-react';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Aviso } from '@/components/bento/Pildoras';
import { conservarLoContado, loContadoDe, type LoContado } from '@/lib/caja/cierreACargar';
import { Carga } from './Carga';

type Props = ComponentProps<typeof Carga> & {
  persona: string;
  /** Si el cierre de ese turno ya está, lo que se muestra en lugar del formulario. */
  yaCargado: ReactNode;
};

/**
 * El cierre del turno elegido. Queda montada al cambiar de turno o de fecha: ahí guarda lo que ya se
 * contó, también si en el medio se pasó por un turno ya cerrado (pedido 240).
 */
export function CargaDelTurno({ persona, yaCargado, inicial, ...props }: Props) {
  const [contado, setContado] = useState<LoContado | null>(null);
  if (yaCargado) return yaCargado;
  return (
    <>
      <Aviso icono={UserRound}>
        Lo cargás como <strong className="text-slate-900">{persona}</strong>: el cierre queda a tu
        nombre.
      </Aviso>
      <Carga
        key={`${inicial.fecha}-${inicial.turno}`}
        {...props}
        inicial={conservarLoContado(inicial, contado)}
        alCambiarDeTurno={(datos) => setContado(loContadoDe(datos))}
      />
    </>
  );
}
