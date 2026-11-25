'use client';

import { Undo2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Boton } from '@/components/bento/Botones';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { useAccionDelMenu } from '@/lib/menu/useAccionDelMenu';
import { usarLaRecetaDelProductoDesdeElPanel } from '../../acciones';

type Props = { productoId: string; presentacionId: string };

/** La presentación deja su receta propia y vuelve a usar la del producto. */
export function BotonDeLaRecetaDelProducto({ productoId, presentacionId }: Props) {
  const router = useRouter();
  const { mensaje, enviando, hacer } = useAccionDelMenu();
  const alTocar = async () => {
    const datos = { productoId, presentacionId };
    if (await hacer(() => usarLaRecetaDelProductoDesdeElPanel(datos))) {
      router.push(`/admin/costos/productos/${productoId}`);
      router.refresh();
    }
  };
  return (
    <div className="relative z-10 space-y-1">
      <Boton tamano="chico" estilo="fantasma" icono={Undo2} disabled={enviando} onClick={alTocar}>
        Usar la del producto
      </Boton>
      <ErrorDeEnvio mensaje={mensaje} />
    </div>
  );
}
