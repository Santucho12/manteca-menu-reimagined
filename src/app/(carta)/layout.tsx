import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '../globals.css';

export const metadata: Metadata = {
  // La foto que muestra WhatsApp al compartir la carta (opengraph-image.jpg) necesita la dirección
  // completa: sin esta base, Next la arma con localhost (pedido 238).
  metadataBase: new URL('https://www.mantecabakeryar.com'),
  title: 'Manteca',
  description: 'Sistema de gestión de Manteca',
};

export default function LayoutRaiz({ children }: { children: ReactNode }) {
  return (
    <html lang="es-AR">
      <body>{children}</body>
    </html>
  );
}
