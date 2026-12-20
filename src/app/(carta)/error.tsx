'use client';

import { BOTON_DE_MANTECA, PantallaDeManteca } from '@/components/errores/PantallaDeManteca';

/** Si el menú no se pudo leer (la base no respondió), se dice en castellano y se reintenta. */
export default function ErrorDeLaCarta({ retry }: { error: unknown; retry: () => void }) {
  return (
    <PantallaDeManteca titulo="No pudimos cargar el menú" texto="Probá de nuevo en un momento.">
      <button type="button" onClick={() => retry()} className={BOTON_DE_MANTECA}>
        Volver a intentar
      </button>
    </PantallaDeManteca>
  );
}
