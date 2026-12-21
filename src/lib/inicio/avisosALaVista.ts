import type { Aviso } from './avisos';

/** La tarjeta tiene alto fijo: entran 4 avisos con el botón, sin barra para desplazarse (Santiago, 2026-11-28) de "Ver todos" abajo; el resto se ve en "Ver todos". */
export const AVISOS_EN_LA_TARJETA = 4;

export function avisosALaVista(avisos: Aviso[]) {
  return {
    visibles: avisos.slice(0, AVISOS_EN_LA_TARJETA),
    ocultos: Math.max(0, avisos.length - AVISOS_EN_LA_TARJETA),
  };
}

/** Los avisos descartados con la X: valen solo el día en que se descartaron. */
export type Descartados = { dia: string; textos: string[] };

export function sinDescartados<T extends { texto: string }>(
  avisos: T[],
  descartados: Descartados | null,
  hoy: string,
): T[] {
  if (!descartados || descartados.dia !== hoy) return avisos;
  return avisos.filter((a) => !descartados.textos.includes(a.texto));
}

/** Los descartados de hoy con un aviso más; los de otro día se olvidan. */
export function conUnDescartado(
  previos: Descartados | null,
  aviso: { texto: string },
  hoy: string,
): Descartados {
  const deHoy = previos?.dia === hoy ? previos.textos : [];
  return { dia: hoy, textos: [...deHoy, aviso.texto] };
}
