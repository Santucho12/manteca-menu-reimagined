'use client';

import { useRouter } from 'next/navigation';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { Interruptor } from '@/components/bento/Interruptor';
import { useAccionDelMenu } from '@/lib/menu/useAccionDelMenu';
import { cambiarEstadoDeRecurrenteDesdeElPanel } from '../acciones-de-configuracion';

/** Pausar o reactivar el fijo: pausado deja de cargarse; al reactivarlo, se carga desde ese día. */
export function EstadoDelFijo({ id, activo }: { id: string; activo: boolean }) {
  const router = useRouter();
  const { mensaje, enviando, hacer } = useAccionDelMenu();
  const cambiar = async () => {
    if (await hacer(() => cambiarEstadoDeRecurrenteDesdeElPanel({ id, activo: !activo }))) {
      router.refresh();
    }
  };
  return (
    <div className="space-y-3">
      <Interruptor
        prendido={activo}
        cambiar={cambiar}
        deshabilitado={enviando}
        texto={activo ? 'Activo: se carga solo' : 'Pausado: no se carga'}
      />
      <p className="text-[13px] text-slate-500">
        Pausado, deja de cargarse. Al reactivarlo, se carga desde ese día.
      </p>
      <ErrorDeEnvio mensaje={mensaje} />
    </div>
  );
}
