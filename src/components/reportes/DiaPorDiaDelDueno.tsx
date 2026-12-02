import { CalendarDays } from 'lucide-react';
import { Fila } from '@/components/bento/Filas';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { formatearPesos } from '@/lib/plata';
import type { FilaDelDiaPorDia } from '@/lib/reportes/diaPorDia';
import { paginaDe } from '@/lib/reportes/paginas';
import type { PeriodosDelReporte } from '@/lib/reportes/periodos';
import { BloqueDeReporte, PaginasDeReporte } from './Partes';

// El día por día del dueño en Balance (Santiago, 2026-11-29, pedido 163).

/** Un monto en el color de lo que es; en cero, un guion gris. */
const Monto = ({ centavos, color }: { centavos: number; color: string }) =>
  centavos ? (
    <span className={`font-semibold tabular-nums ${color}`}>{formatearPesos(centavos)}</span>
  ) : (
    <span className="text-slate-300">—</span>
  );

const columnasDe = (porMes: boolean): Columna<FilaDelDiaPorDia>[] => [
  {
    titulo: porMes ? 'Mes' : 'Día',
    celda: (f) => (
      <span className="flex flex-col items-center leading-tight">
        <span>{f.texto}</span>
        {f.detalle ? (
          <span className="text-[11px] font-normal text-slate-400">{f.detalle}</span>
        ) : null}
      </span>
    ),
  },
  {
    titulo: 'Vendiste',
    celda: (f) => <Monto centavos={f.vendidoCentavos} color="text-emerald-700" />,
  },
  {
    titulo: 'Gastaste',
    celda: (f) => <Monto centavos={f.gastadoCentavos} color="text-rose-600" />,
  },
  {
    titulo: 'Retiraste',
    celda: (f) => <Monto centavos={f.retiradoCentavos} color="text-violet-700" />,
  },
];

/** En el celular, cada monto en su línea, entera: en una sola, el detalle se corta. */
function EnElCelular({ f }: { f: FilaDelDiaPorDia }) {
  const montos = [
    ['Vendiste', f.vendidoCentavos, 'text-emerald-700'],
    ['Gastaste', f.gastadoCentavos, 'text-rose-600'],
    ['Retiraste', f.retiradoCentavos, 'text-violet-700'],
  ] as const;
  return montos.map(([texto, centavos, color]) => (
    <span key={texto} className="flex w-full justify-between text-[13px] text-slate-500">
      {texto}
      <Monto centavos={centavos} color={color} />
    </span>
  ));
}

type Props = {
  filas: FilaDelDiaPorDia[];
  porMes: boolean;
  ruta: string;
  periodos: PeriodosDelReporte;
};

/** Lo vendido, lo gastado y lo retirado de la caja, cada día o cada mes. */
export function DiaPorDiaDelDueno({ filas, porMes, ruta, periodos }: Props) {
  const titulo = porMes ? 'Mes por mes' : 'Día por día';
  const pagina = paginaDe(filas, periodos.pagina);
  return (
    <BloqueDeReporte
      titulo={titulo}
      nota="Lo que vendiste, lo que gastaste y lo que retiraste de la caja."
      icono={CalendarDays}
      tono="apagado"
    >
      <Tabla
        etiqueta={titulo}
        filas={pagina.filas}
        clave={(f) => f.clave}
        columnas={columnasDe(porMes)}
        apagada={(f) => f.sinMovimiento}
        tarjeta={(f) => (
          <Fila
            ficha={null}
            titulo={f.texto}
            detalle={
              f.sinMovimiento
                ? [f.detalle, 'sin movimiento'].filter(Boolean).join(' · ')
                : (f.detalle ?? undefined)
            }
            chips={f.sinMovimiento ? null : <EnElCelular f={f} />}
          />
        )}
      />
      <PaginasDeReporte
        ruta={ruta}
        periodos={periodos}
        pagina={pagina.pagina}
        paginas={pagina.paginas}
      />
    </BloqueDeReporte>
  );
}
