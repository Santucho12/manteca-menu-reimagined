import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { esElMesDeHoy, mesAnterior, mesSiguiente, nombreDelMes } from '@/lib/gastos/meses';
import { cn } from '@/lib/utils';

const FLECHA =
  'grid size-9 place-items-center rounded-full bg-white text-slate-600 ring-1 ring-slate-200 transition-all hover:text-slate-900 hover:shadow-md pointer-coarse:size-11';

type Props = {
  mes: string;
  hoy: string;
  /** El enlace de la lista en otro mes, con sus demás filtros. */
  enlace: (mes: string) => string;
  /** En una franja de color (Pagados, pedido 198): el mes en blanco. */
  sobreColor?: boolean;
};

/**
 * El mes de una lista, con flechas: no se pasa del mes de hoy. Cambiar de mes no lleva arriba de
 * todo (pedido 188). La comparten Pagados y Compras (pedido 199).
 */
export function MesDeLaLista({ mes, hoy, enlace, sobreColor = false }: Props) {
  return (
    <div className="flex items-center gap-1.5">
      <Link
        href={enlace(mesAnterior(mes))}
        scroll={false}
        aria-label="Mes anterior"
        className={FLECHA}
      >
        <ChevronLeft size={16} aria-hidden="true" />
      </Link>
      <span
        className={cn(
          'min-w-32 text-center text-sm font-semibold capitalize',
          sobreColor ? 'text-white' : 'text-slate-900',
        )}
      >
        {nombreDelMes(mes)}
      </span>
      {esElMesDeHoy(mes, hoy) ? (
        <span aria-hidden="true" className="size-9" />
      ) : (
        <Link
          href={enlace(mesSiguiente(mes))}
          scroll={false}
          aria-label="Mes siguiente"
          className={FLECHA}
        >
          <ChevronRight size={16} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
