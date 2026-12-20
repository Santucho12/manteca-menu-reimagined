import type { ReactNode } from 'react';
import { Fila } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { formatearPesos } from '@/lib/plata';
import { anchoDeBarra } from '@/lib/reportes/productos';

export type FilaDeReparto = {
  clave: string;
  /** El nombre como texto: el título de la tarjeta del celular. */
  texto: string;
  /** El nombre armado de la tabla (con su detalle); si no viene, el texto. */
  nombre?: ReactNode;
  cantidad?: number;
  montoCentavos: number;
  /** Lo que representa del total, en por ciento: con eso la tabla suma la columna «Representa». */
  parte?: number | null;
  /** El ticket promedio: con él la tabla suma su columna (Por turno). */
  ticketCentavos?: number | null;
  /** La hora en que más se vende («10 a 11 h»): con ella la tabla suma su columna (Por turno). */
  horaPico?: string | null;
  /** Su color: el de su tajada en Cobros, el de su turno en Por turno. */
  color?: string;
};

type PropsDeReparto = {
  etiqueta: string;
  titulo: string;
  tituloDeCantidad?: string;
  filas: FilaDeReparto[];
  /** El ancho de la primera columna: más ancha si los nombres son largos (proveedores). */
  anchoDelNombre?: string;
};

const columnaDeCantidad = (titulo: string): Columna<FilaDeReparto> => ({
  titulo,
  celda: (f) => <span className="tabular-nums">{f.cantidad}</span>,
});

const COLUMNA_DEL_TICKET: Columna<FilaDeReparto> = {
  titulo: 'Ticket promedio',
  celda: (f) =>
    f.ticketCentavos == null ? (
      '—'
    ) : (
      <span className="tabular-nums">{formatearPesos(f.ticketCentavos)}</span>
    ),
};

const COLUMNA_DE_HORA_PICO: Columna<FilaDeReparto> = {
  titulo: 'Hora pico',
  celda: (f) => (f.horaPico ? <span className="tabular-nums">{f.horaPico}</span> : '—'),
};

/** El cuadradito del color de su tajada. */
const Muestra = ({ color }: { color: string }) => (
  <span
    aria-hidden="true"
    className="h-3 w-3 shrink-0 rounded-[4px]"
    style={{ background: color }}
  />
);

const NombreConColor = ({ f }: { f: FilaDeReparto }) => (
  <span className="inline-flex items-center gap-2">
    {f.color ? <Muestra color={f.color} /> : null}
    {f.nombre ?? f.texto}
  </span>
);

/** Lo que representa: con color, una barrita de su tajada y el número; si no, la píldora. */
function Representa({ f }: { f: FilaDeReparto }) {
  if (f.parte === null || f.parte === undefined) return '—';
  if (!f.color) return <Chip>{f.parte} %</Chip>;
  return (
    <span className="flex w-full max-w-[140px] items-center gap-2">
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
        <span
          className="block h-full rounded-full"
          style={{ width: `${anchoDeBarra(f.parte)}%`, background: f.color }}
        />
      </span>
      <span className="min-w-10 whitespace-nowrap text-right text-[12px] font-bold tabular-nums text-slate-700">
        {f.parte} %
      </span>
    </span>
  );
}

const COLUMNA_DE_PARTE: Columna<FilaDeReparto> = {
  titulo: 'Representa',
  celda: (f) => <Representa f={f} />,
};

/** Cada fila de un total repartido, con su monto y, si la trae, su parte del total. */
export function TablaDeReparto({
  etiqueta,
  titulo,
  tituloDeCantidad,
  filas,
  anchoDelNombre = 'minmax(0,2fr)',
}: PropsDeReparto) {
  const conParte = filas.some((f) => f.parte !== undefined);
  const conTicket = filas.some((f) => f.ticketCentavos !== undefined);
  const conHoraPico = filas.some((f) => f.horaPico !== undefined);
  const columnas: Columna<FilaDeReparto>[] = [
    { titulo, ancho: anchoDelNombre, celda: (f) => <NombreConColor f={f} /> },
    ...(tituloDeCantidad ? [columnaDeCantidad(tituloDeCantidad)] : []),
    {
      titulo: 'Monto',
      celda: (f) => (
        <span className="font-semibold tabular-nums text-slate-900">
          {formatearPesos(f.montoCentavos)}
        </span>
      ),
    },
    ...(conTicket ? [COLUMNA_DEL_TICKET] : []),
    ...(conHoraPico ? [COLUMNA_DE_HORA_PICO] : []),
    ...(conParte ? [COLUMNA_DE_PARTE] : []),
  ];
  return (
    <Tabla
      etiqueta={etiqueta}
      filas={filas}
      clave={(f) => f.clave}
      columnas={columnas}
      tarjeta={(f) => (
        <Fila
          ficha={f.color ? <Muestra color={f.color} /> : null}
          titulo={f.texto}
          detalle={[
            formatearPesos(f.montoCentavos),
            f.ticketCentavos == null ? null : `ticket ${formatearPesos(f.ticketCentavos)}`,
            f.horaPico ? `pico ${f.horaPico}` : null,
            f.parte == null ? null : `${f.parte} %`,
          ]
            .filter(Boolean)
            .join(' · ')}
        />
      )}
    />
  );
}
