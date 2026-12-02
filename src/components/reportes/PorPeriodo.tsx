import { ArrowUpRight, Trophy } from 'lucide-react';
import { Fila } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { TONOS } from '@/components/bento/tonos';
import { formatearPesos } from '@/lib/plata';
import type { Escala } from '@/lib/reportes/agrupar';
import type { FilaDelPeriodo } from '@/lib/reportes/tablaDelPeriodo';
import { cuantas } from '@/lib/reportes/ventas';
import { cn } from '@/lib/utils';

/** Verde en Ventas, que entra plata; rojo en Gastos, que sale. */
export type TonoDelPeriodo = 'bien' | 'mal';

type Opciones = { escala: Escala; conVentas: boolean; tono: TonoDelPeriodo };

const Mejor = ({ escala }: { escala: Escala }) => (
  <Chip tono="bien" icono={Trophy}>
    {escala === 'dia' ? 'Mejor día' : 'Mejor mes'}
  </Chip>
);

/** La fecha y, debajo, el día de la semana y si fue el que más vendió. */
function Cuando({ fila, o }: { fila: FilaDelPeriodo; o: Opciones }) {
  const marca = o.conVentas && fila.mejor;
  return (
    <span className="flex flex-col items-center gap-1 leading-tight">
      <span>{fila.texto}</span>
      {fila.detalle || marca ? (
        <span className="flex items-center gap-1.5 text-[11px] font-normal text-slate-400">
          {fila.detalle}
          {marca ? <Mejor escala={o.escala} /> : null}
        </span>
      ) : null}
    </span>
  );
}

/** El monto y su barra contra el día o el mes que más movió, en el color del apartado. */
function MontoConBarra({ fila, tono }: { fila: FilaDelPeriodo; tono: TonoDelPeriodo }) {
  return (
    <span className="flex w-full max-w-[220px] flex-col items-center gap-1.5">
      <span className="font-semibold tabular-nums text-slate-900">
        {formatearPesos(fila.montoCentavos)}
      </span>
      <span className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
        <span
          className={cn('block h-full rounded-full', TONOS[tono].punto)}
          style={{ width: `${fila.barra}%` }}
        />
      </span>
    </span>
  );
}

/** El ticket del día: en verde, con su flecha, si quedó arriba del ticket del período. */
function Ticket({ fila }: { fila: FilaDelPeriodo }) {
  if (fila.ticketCentavos === null) return <span className="text-slate-400">—</span>;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 tabular-nums',
        fila.ticketArriba ? 'font-semibold text-emerald-700' : 'text-slate-500',
      )}
    >
      {formatearPesos(fila.ticketCentavos)}
      {fila.ticketArriba ? (
        <ArrowUpRight size={13} aria-label="Arriba del ticket del período" />
      ) : null}
    </span>
  );
}

function columnasDe(o: Opciones): Columna<FilaDelPeriodo>[] {
  const cuando: Columna<FilaDelPeriodo> = {
    titulo: o.escala === 'dia' ? 'Día' : 'Mes',
    celda: (f) => <Cuando fila={f} o={o} />,
  };
  const monto: Columna<FilaDelPeriodo> = {
    titulo: 'Monto',
    ancho: 'minmax(0,1.4fr)',
    celda: (f) => <MontoConBarra fila={f} tono={o.tono} />,
  };
  if (!o.conVentas) return [cuando, monto];
  const ventas: Columna<FilaDelPeriodo> = {
    titulo: 'Ventas',
    celda: (f) => <span className="font-medium tabular-nums text-slate-700">{f.cantidad}</span>,
  };
  return [cuando, ventas, monto, { titulo: 'Ticket promedio', celda: (f) => <Ticket fila={f} /> }];
}

const detalleEnElCelular = (f: FilaDelPeriodo, conVentas: boolean) =>
  [
    f.detalle,
    conVentas ? cuantas(f.cantidad, 'venta', 'ventas') : null,
    conVentas && f.ticketCentavos !== null ? `ticket ${formatearPesos(f.ticketCentavos)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

/** Un renglón por día o por mes: lo que no movió nada, apagado. */
export function TablaPorPeriodo({ filas, ...o }: Opciones & { filas: FilaDelPeriodo[] }) {
  return (
    <Tabla
      etiqueta={o.escala === 'dia' ? 'Por día' : 'Por mes'}
      filas={filas}
      clave={(f) => f.clave}
      columnas={columnasDe(o)}
      apagada={(f) => f.sinMovimiento}
      tarjeta={(f) => (
        <Fila
          ficha={null}
          titulo={f.texto}
          detalle={detalleEnElCelular(f, o.conVentas) || undefined}
          chips={o.conVentas && f.mejor ? <Mejor escala={o.escala} /> : null}
          derecha={<MontoConBarra fila={f} tono={o.tono} />}
        />
      )}
    />
  );
}
