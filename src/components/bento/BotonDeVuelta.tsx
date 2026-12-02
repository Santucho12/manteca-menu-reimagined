'use client';

import { History } from 'lucide-react';
import type { ReactNode } from 'react';
import { useUrlParaVolver } from '@/lib/panel/useVisitas';
import { BotonEnlace } from './Botones';

/** Un botón que vuelve a una lista con los filtros con los que se la estaba mirando. */
export function BotonDeVuelta({ href, children }: { href: string; children: ReactNode }) {
  return (
    <BotonEnlace href={useUrlParaVolver(href)} icono={History}>
      {children}
    </BotonEnlace>
  );
}
