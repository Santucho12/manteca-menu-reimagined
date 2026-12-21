'use client';

import { Power } from 'lucide-react';
import { BotonDeEstado } from '@/components/bento/BotonDeEstado';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { cambiarEstadoDePreparacionDesdeElPanel } from '../acciones';

const SI_SE_DESACTIVA =
  'Si ya no la hacés, desactivala: no se borra y las recetas que la llevan la siguen usando.';
const SI_SE_REACTIVA = 'No se ofrece para recetas nuevas. Las que ya la llevan la siguen usando.';

/** Sacar una preparación que ya no se hace, o volver a usarla (pedido 242). */
export function EstadoDeLaPreparacion({ id, activa }: { id: string; activa: boolean }) {
  return (
    <Grilla>
      <Bloque
        ancho="tercio"
        titulo={activa ? 'En uso' : 'Desactivada'}
        nota={activa ? SI_SE_DESACTIVA : SI_SE_REACTIVA}
        icono={Power}
        tono="apagado"
      >
        <BotonDeEstado id={id} activo={activa} cambiar={cambiarEstadoDePreparacionDesdeElPanel} />
      </Bloque>
    </Grilla>
  );
}
