'use client';

import { BOTON_DE_MANTECA, PantallaDeManteca } from '@/components/errores/PantallaDeManteca';
import './globals.css';

// Lo que rompe un layout raíz: reemplaza la página entera, con su propio <html>.
export default function ErrorGeneral({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="es-AR">
      <body>
        <title>Algo salió mal — Manteca</title>
        <PantallaDeManteca
          titulo="Algo salió mal"
          texto="No pudimos mostrar esta página. Probá de nuevo en un momento."
        >
          <button type="button" onClick={() => retry()} className={BOTON_DE_MANTECA}>
            Volver a intentar
          </button>
        </PantallaDeManteca>
      </body>
    </html>
  );
}
