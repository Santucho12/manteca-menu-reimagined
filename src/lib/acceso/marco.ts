import type { Aviso } from '../inicio/avisos';
import { sinDescartados, type Descartados } from '../inicio/avisosALaVista';

/** Lo que el menú necesita de un aviso de Inicio: a qué sección le suma y cuánto (pedido 243). */
export type AvisoDelMarco = Pick<Aviso, 'texto' | 'seccion' | 'cantidad'>;

/**
 * Cuánto hay para atender en esas secciones: lo que cuentan sus avisos de Inicio, sin los que se
 * eliminaron hoy. Sale de los avisos y no de otra cuenta, para que Inicio y el menú digan lo mismo.
 */
export function numeroDeLasSecciones(
  avisos: AvisoDelMarco[],
  claves: string[],
  descartados: Descartados | null,
  hoy: string,
): number | null {
  const total = sinDescartados(avisos, descartados, hoy)
    .filter((aviso) => aviso.seccion && claves.includes(aviso.seccion))
    .reduce((suma, aviso) => suma + (aviso.cantidad ?? 0), 0);
  return total > 0 ? total : null;
}
