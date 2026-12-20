import type { Metadata } from 'next';
import { BotonDeVuelta } from '@/components/errores/BotonDeVuelta';
import { PantallaDeManteca } from '@/components/errores/PantallaDeManteca';
import './globals.css';

export const metadata: Metadata = {
  title: 'No encontramos esta página — Manteca',
  description: 'Puede que el enlace esté mal o que ya no exista.',
};

// Una sola para la carta y el panel: hay dos layouts raíz y ninguno arma la del otro.
export default function NoExiste() {
  return (
    <html lang="es-AR">
      <body>
        <PantallaDeManteca
          titulo="No encontramos esta página"
          texto="Puede que el enlace esté mal o que ya no exista."
        >
          <BotonDeVuelta />
        </PantallaDeManteca>
      </body>
    </html>
  );
}
