import { diferenciaDeFondo } from '../caja/fondo';
import type { DiferenciaDeMedio } from '../caja/diferencias';
import type { Turno } from '../caja/turnos';

type Cierre = {
  id: string;
  fecha: string;
  turno: Turno;
  persona: string;
  diferencias: DiferenciaDeMedio[];
  fondoInicialCentavos: number;
};

/** Los cierres con algún medio que falta o sobra el umbral o más; cada uno con solo esos medios. */
export function conDiferenciaGrande(filas: Cierre[], umbralCentavos: number) {
  return filas
    .map((f) => ({
      ...f,
      diferencias: f.diferencias.filter((d) => Math.abs(d.centavos) >= umbralCentavos),
    }))
    .filter((f) => f.diferencias.length > 0);
}

export type FondoDistinto = Pick<Cierre, 'id' | 'fecha' | 'turno' | 'persona'> & {
  diferenciaCentavos: number;
};

/** Los cierres que arrancaron con otro fondo del que quedó en el cierre anterior (tapa faltantes). */
export function conFondoDistinto(
  filas: Cierre[],
  anteriores: Map<string, number | null>,
): FondoDistinto[] {
  return filas.flatMap((f) => {
    const diferencia = diferenciaDeFondo(f.fondoInicialCentavos, anteriores.get(f.id) ?? null);
    if (!diferencia) return [];
    const { id, fecha, turno, persona } = f;
    return [{ id, fecha, turno, persona, diferenciaCentavos: diferencia }];
  });
}

/** Lo que suma Caja en el menú lateral; la diferencia grande ya está entre las diferencias. */
export const numeroDeCaja = (
  conDiferencia: { cantidad: number },
  fondo?: { cantidad: number },
  ayer?: { turnos: number[] } | null,
) => conDiferencia.cantidad + (fondo?.cantidad ?? 0) + (ayer?.turnos.length ?? 0);
