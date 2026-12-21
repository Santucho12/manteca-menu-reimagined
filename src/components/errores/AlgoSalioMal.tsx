'use client';

import { Home, RotateCw, TriangleAlert } from 'lucide-react';
import { Boton, BotonEnlace } from '@/components/bento/Botones';
import { Vacio } from '@/components/bento/Pildoras';

/** El error de una pantalla del panel, con la cara del panel: reintentar o volver al inicio. */
export function AlgoSalioMal({ reintentar }: { reintentar: () => void }) {
  return (
    <Vacio
      icono={TriangleAlert}
      titulo="No pudimos mostrar esta pantalla"
      texto="Probá de nuevo en un momento. Si sigue igual, revisá la conexión."
      accion={
        <div className="flex flex-wrap justify-center gap-2">
          <Boton estilo="oscuro" icono={RotateCw} onClick={reintentar}>
            Volver a intentar
          </Boton>
          <BotonEnlace href="/admin" icono={Home}>
            Volver al inicio
          </BotonEnlace>
        </div>
      }
    />
  );
}
