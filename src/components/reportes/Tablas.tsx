import type { ReactNode } from 'react';
import { Fila } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { formatearPesos } from '@/lib/plata';
import { etiquetaDe, type Escala, type Punto } from '@/lib/reportes/agrupar';
import { textoDeVariacion, type Variacion } from '@/lib/reportes/comparacion';
import { ticketPromedio } from '@/lib/reportes/ventas';

/** Cuánto cambió contra la comparación: verde si mejora, rojo si empeora (en gastos, al revés). */
export function ChipDeVariacion({
  variacion,
  subirEsBueno = true,
}: {
  variacion: Variacion;
  subirEsBueno?: boolean;
}) {
  if (!variacion) return <span className="text-slate-300">—</span>;
  const sube = variacion.diferenciaCentavos > 0;
  const tono =
    variacion.diferenciaCentavos === 0 ? 'apagado' : sube === subirEsBueno ? 'bien' : 'mal';
  return <Chip tono={tono}>{textoDeVariacion(variacion)}</Chip>;
}

export type FilaComparada = {
  clave: string;
  nombre: ReactNode;
  cantidad?: number;
  montoCentavos: number;
  variacion: Variacion;
};

type PropsComparada = {
  etiqueta: string;
  titulo: string;
  tituloDeCantidad?: string;
  filas: FilaComparada[];
  subirEsBueno?: boolean;
};

/** Cada fila con su monto y cuánto cambió contra el período de comparación. */
export function TablaComparada({
  etiqueta,
  titulo,
  tituloDeCantidad,
  filas,
  subirEsBueno = true,
}: PropsComparada) {
  const columnas: Columna<FilaComparada>[] = [
    { titulo, ancho: 'minmax(0,2fr)', celda: (f) => f.nombre },
    ...(tituloDeCantidad
      ? [
          {
            titulo: tituloDeCantidad,
            celda: (f: FilaComparada) => <span className="tabular-nums">{f.cantidad}</span>,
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
    {
      titulo: 'Contra la comparación',
      ancho: 'minmax(0,1.4fr)',
      celda: (f) => <ChipDeVariacion variacion={f.variacion} subirEsBueno={subirEsBueno} />,
    },
  ];
  return (
    <Tabla
      etiqueta={etiqueta}
      filas={filas}
      clave={(f) => f.clave}
      columnas={columnas}
      tarjeta={(f) => (
        <Fila
          ficha={null}
          titulo={typeof f.nombre === 'string' ? f.nombre : f.clave}
          detalle={formatearPesos(f.montoCentavos)}
          chips={<ChipDeVariacion variacion={f.variacion} subirEsBueno={subirEsBueno} />}
        />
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
                {formatearPesos(ticketPromedio(p.montoCentavos, p.cantidad) ?? 0)}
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
          detalle={conVentas ? `${p.cantidad} ventas` : undefined}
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
