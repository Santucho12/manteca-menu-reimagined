'use client';

import { Undo2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Boton } from '@/components/bento/Botones';
import { useAccionDelMenu } from '@/lib/menu/useAccionDelMenu';
import { volverAPorPagarDesdeElPanel } from './acciones';

/** Lo quitado con «No se paga» vuelve a por pagar, por si se tocó por error (pedido 172). */
export function VolverAPorPagar({ id }: { id: string }) {
  const router = useRouter();
  const { mensaje, enviando, hacer } = useAccionDelMenu();
  const volver = async () => {
    if (await hacer(() => volverAPorPagarDesdeElPanel({ id }))) {
      toast.success('Volvió a por pagar');
      router.refresh();
    }
  };
  return (
    <span className="flex flex-col items-center gap-1">
      <Boton tamano="chico" icono={Undo2} disabled={enviando} onClick={volver}>
        Volver a por pagar
      </Boton>
      {mensaje ? <span className="text-xs font-medium text-rose-600">{mensaje}</span> : null}
    </span>
  );
}
