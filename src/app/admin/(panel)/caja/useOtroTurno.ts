import { useRouter } from 'next/navigation';
import { destinoDeLaFecha } from '@/lib/caja/cierreACargar';
import type { DatosDeCierre } from '@/lib/caja/esquemas';

/** Otra fecha u otro turno pide de nuevo su fondo y lo anotado; antes de irse, avisa lo contado. */
export function useOtroTurno(
  inicial: Pick<DatosDeCierre, 'fecha'>,
  hoy: string | undefined,
  alIrse: () => void,
) {
  const router = useRouter();
  const ir = (destino: string | null) => {
    if (!destino) return;
    alIrse();
    router.push(destino);
  };
  return {
    irALaFecha: (fecha: string) => ir(hoy ? destinoDeLaFecha(fecha, inicial.fecha, hoy) : null),
    irAlTurno: (turno: '1' | '2') => ir(`/admin/caja?fecha=${inicial.fecha}&turno=${turno}`),
  };
}
