'use client';

import { useRouter } from 'next/navigation';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { Interruptor } from '@/components/bento/Interruptor';
import { useAccionDelMenu } from '@/lib/menu/useAccionDelMenu';
import { cambiarEstadoDeCanalDesdeElPanel } from '../../acciones';

/** Prender o apagar el tipo de venta: nada se borra y las ventas que ya lo usan quedan como estaban. */
export function EstadoDelCanal({ id, activo }: { id: string; activo: boolean }) {
  const router = useRouter();
  const { mensaje, enviando, hacer } = useAccionDelMenu();
  const cambiar = async () => {
    if (await hacer(() => cambiarEstadoDeCanalDesdeElPanel({ id, activo: !activo })))
      router.refresh();
  };
  return (
    <div className="space-y-3">
      <Interruptor
        prendido={activo}
        cambiar={cambiar}
        deshabilitado={enviando}
        texto={activo ? 'Se ofrece en Vender' : 'No se ofrece en Vender'}
      />
      <ErrorDeEnvio mensaje={mensaje} />
    </div>
  );
}
