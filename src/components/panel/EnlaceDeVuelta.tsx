'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useUrlParaVolver } from '@/lib/panel/useVisitas';

/** Un enlace para volver a una lista: la deja con los filtros con los que se la estaba mirando. */
export function EnlaceDeVuelta(props: { href: string; className: string; children: ReactNode }) {
  const { href, ...resto } = props;
  return <Link href={useUrlParaVolver(href)} {...resto} />;
}
