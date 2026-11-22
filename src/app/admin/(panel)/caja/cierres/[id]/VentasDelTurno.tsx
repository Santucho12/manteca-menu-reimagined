import { Receipt } from 'lucide-react';
import { ListaDeVentas } from '@/app/admin/(panel)/ventas/PiezasDeVentas';
import { Bloque } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { cantidadDeResultados } from '@/lib/panel/lista';
import type { FilaDeVenta } from '@/lib/ventas/consultas';

type Props = { filas: FilaDeVenta[]; tipos: string[] };

/** Las ventas que se cobraron en el turno del cierre, de las que sale lo esperado (2026-11-21). */
export function VentasDelTurno({ filas, tipos }: Props) {
  return (
    <Bloque
      lleno
      titulo="Ventas del turno"
      nota="Las que se cobraron en este turno: de ellas sale lo esperado. Tocá una para verla."
      icono={Receipt}
      tono="violeta"
      accion={<Chip tono="violeta">{cantidadDeResultados(filas.length)}</Chip>}
    >
      {filas.length === 0 ? (
        <p className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-10 text-center text-sm text-slate-500 md:mx-7">
          No hubo ventas en este turno.
        </p>
      ) : (
        <ListaDeVentas filas={filas} tipos={tipos} />
      )}
    </Bloque>
  );
}
