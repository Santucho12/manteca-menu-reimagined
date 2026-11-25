'use client';

import { Power, RotateCcw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAccionDelMenu } from '@/lib/menu/useAccionDelMenu';
import type { Resultado } from '@/lib/resultado';
import { Boton } from './Botones';
import { ErrorDeEnvio } from './Campos';

type Props = {
  id: string;
  activo: boolean;
  cambiar: (datos: { id: string; activo: boolean }) => Promise<Resultado<unknown>>;
};

/** Desactivar o reactivar: nada se borra, y lo que ya se cargó con esto queda como estaba. */
export function BotonDeEstado({ id, activo, cambiar }: Props) {
  const router = useRouter();
  const { mensaje, enviando, hacer } = useAccionDelMenu();
  const alTocar = async () => {
    if (await hacer(() => cambiar({ id, activo: !activo }))) router.refresh();
  };
  return (
    <div className="space-y-2">
      <Boton
        estilo={activo ? 'cancelar' : 'principal'}
        icono={activo ? Power : RotateCcw}
        ancho
        disabled={enviando}
        onClick={alTocar}
      >
        {activo ? 'Desactivar' : 'Reactivar'}
      </Boton>
      <ErrorDeEnvio mensaje={mensaje} />
    </div>
  );
}
