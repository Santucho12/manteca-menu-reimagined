'use client';

import { useSyncExternalStore } from 'react';
import { vueltaDesde } from '@/lib/errores/vuelta';
import { BOTON_DE_MANTECA } from './PantallaDeManteca';

const sinCambios = () => () => {};
const rutaDelNavegador = () => window.location.pathname;
// El servidor no sabe qué dirección se pidió: arranca en el menú y el navegador corrige.
const rutaDelServidor = () => '/';

/** Vuelve a donde estaba cada uno: al panel o al menú. Recarga entera: cambia de layout raíz. */
export function BotonDeVuelta() {
  const vuelta = vueltaDesde(useSyncExternalStore(sinCambios, rutaDelNavegador, rutaDelServidor));
  return (
    <a href={vuelta.href} className={BOTON_DE_MANTECA}>
      {vuelta.texto}
    </a>
  );
}
