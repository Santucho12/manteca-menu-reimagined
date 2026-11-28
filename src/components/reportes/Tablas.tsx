import type { ReactNode } from 'react';
import { Fila } from '@/components/bento/Filas';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { formatearPesos } from '@/lib/plata';
import { etiquetaDe, type Escala, type Punto } from '@/lib/reportes/agrupar';
import { cuantas, ticketPromedio } from '@/lib/reportes/ventas';

export type FilaDeReparto = {
  clave: string;
  /** El nombre como texto: el título de la tarjeta del celular. */
  texto: string;
  /** El nombre armado de la tabla (con su detalle); si no viene, el texto. */
  nombre?: ReactNode;
  cantidad?: number;
  montoCentavos: number;
};

type PropsDeReparto = {
  etiqueta: string;
  titulo: string;
  tituloDeCantidad?: string;
  filas: FilaDeReparto[];
};

/** Cada fila de un total repartido, con su monto. */
export function TablaDeReparto({ etiqueta, titulo, tituloDeCantidad, filas }: PropsDeReparto) {
  const columnas: Columna<FilaDeReparto>[] = [
    { titulo, ancho: 'minmax(0,2fr)', celda: (f) => f.nombre ?? f.texto },
    ...(tituloDeCantidad
      ? [
          {
            titulo: tituloDeCantidad,
            celda: (f: FilaDeReparto) => <span className="tabular-nums">{f.cantidad}</span>,
          },
        ]
      : []),
    {
      titulo: 'Monto',
      celda: (f) => (
        <span className="font-semibold tabular-nums text-slate-900">
          {formatearPesos(f.montoCentavos)}
        </span>
      ),
    },
  ];
  return (
    <Tabla
      etiqueta={etiqueta}
      filas={filas}
      clave={(f) => f.clave}
      columnas={columnas}
      tarjeta={(f) => (
        <Fila ficha={null} titulo={f.texto} detalle={formatearPesos(f.montoCentavos)} />
      )}
    />
  );
}

const textoDe = (clave: string, escala: Escala) =>
  escala === 'dia' ? fechaParaMostrar(clave) : etiquetaDe(clave, escala);

/** Un renglón por día o por mes; con ventas suma la cantidad y el ticket promedio. */
export function TablaPorPeriodo({
  filas,
  escala,
  conVentas = false,
}: {
  filas: Punto[];
  escala: Escala;
  conVentas?: boolean;
}) {
  const columnas: Columna<Punto>[] = [
    { titulo: escala === 'dia' ? 'Día' : 'Mes', celda: (p) => textoDe(p.clave, escala) },
    ...(conVentas
      ? [
          {
            titulo: 'Ventas',
            celda: (p: Punto) => <span className="tabular-nums">{p.cantidad}</span>,
          },
        ]
      : []),
    {
      titulo: 'Monto',
      celda: (p) => (
        <span className="font-semibold tabular-nums text-slate-900">
          {formatearPesos(p.montoCentavos)}
        </span>
      ),
    },
    ...(conVentas
      ? [
          {
            titulo: 'Ticket promedio',
            celda: (p: Punto) => (
              <span className="tabular-nums">
                {p.cantidad ? formatearPesos(ticketPromedio(p.montoCentavos, p.cantidad)!) : '—'}
              </span>
            ),
          },
        ]
      : []),
  ];
  return (
    <Tabla
      etiqueta={escala === 'dia' ? 'Por día' : 'Por mes'}
      filas={filas}
      clave={(p) => p.clave}
      columnas={columnas}
      tarjeta={(p) => (
        <Fila
          ficha={null}
          titulo={textoDe(p.clave, escala)}
          detalle={conVentas ? cuantas(p.cantidad, 'venta', 'ventas') : undefined}
          derecha={
            <span className="font-display font-bold tabular-nums">
              {formatearPesos(p.montoCentavos)}
            </span>
          }
        />
      )}
    />
  );
}
