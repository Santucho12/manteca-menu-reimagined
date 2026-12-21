'use client';

import { TriangleAlert } from 'lucide-react';
import { Escena } from '@/components/bento/Escena';
import { AlgoSalioMal } from '@/components/errores/AlgoSalioMal';

/** Una pantalla del panel que rompió: la barra sigue, para irse a otra sección. */
export default function ErrorDelPanel({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Escena titulo="Algo salió mal" icono={TriangleAlert}>
      <AlgoSalioMal reintentar={() => retry()} />
    </Escena>
  );
}
