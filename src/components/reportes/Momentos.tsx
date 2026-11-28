import { CalendarRange, Clock, SunMoon } from 'lucide-react';
import { Fila } from '@/components/bento/Filas';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { formatearPesos } from '@/lib/plata';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
import {
  notaDeLaHora,
  porDiaDeLaSemana,
  porHora,
  porTurnoDeVentas,
  sinHora,
  type MomentoLeido,
} from '@/lib/reportes/momentos';
import type { Periodo } from '@/lib/reportes/periodos';
import { GraficoDeBarras } from './Graficos';
import { BloqueDeReporte } from './Partes';
import { TablaDeReparto } from './Tablas';

type Dia = ReturnType<typeof porDiaDeLaSemana>[number];
const pesos = (c: number | null) => (c === null ? '—' : formatearPesos(c));
const enNumeros = (texto: string) => <span className="tabular-nums">{texto}</span>;

const COLUMNAS_DE_DIA: Columna<Dia>[] = [
  { titulo: 'Día', celda: (d) => d.nombre },
  { titulo: 'Ventas', celda: (d) => enNumeros(String(d.ventas)) },
  { titulo: 'Total', celda: (d) => enNumeros(formatearPesos(d.montoCentavos)) },
  {
    titulo: 'Promedio por día',
    celda: (d) => (
      <span className="font-semibold tabular-nums text-slate-900">{pesos(d.promedioCentavos)}</span>
    ),
  },
];

/** Cada día de la semana con su promedio: el total solo engaña si un mes tiene cinco sábados. */
export function PorDiaDeLaSemana({
  filas,
  periodo,
  hoy,
}: {
  filas: MomentoLeido[];
  periodo: Periodo;
  hoy: string;
}) {
  const dias = porDiaDeLaSemana(filas, periodo, hoy);
  const barras = dias.map((d) => ({ nombre: d.nombre, montoCentavos: d.promedioCentavos ?? 0 }));
  return (
    <BloqueDeReporte
      titulo="Por día de la semana"
      nota="El promedio es lo vendido ese día de la semana dividido por cuántos hubo en el período."
      icono={CalendarRange}
      tono="bien"
      ancho="mitad"
    >
      <GraficoDeBarras
        datos={barras}
        color={COLOR_DE_REPORTE.ventas}
        limite={7}
        etiqueta="Gráfico por día de la semana"
      />
      <Tabla
        etiqueta="Por día de la semana"
        filas={dias}
        clave={(d) => String(d.dia)}
        columnas={COLUMNAS_DE_DIA}
        tarjeta={(d) => (
          <Fila
            ficha={null}
            titulo={d.nombre}
            detalle={`promedio ${pesos(d.promedioCentavos)} · total ${formatearPesos(d.montoCentavos)}`}
          />
        )}
      />
    </BloqueDeReporte>
  );
}

/** Cuánto se vende a cada hora, en Argentina. */
export function PorHora({ filas }: { filas: MomentoLeido[] }) {
  const horas = porHora(filas).map((h) => ({ nombre: h.texto, montoCentavos: h.montoCentavos }));
  return (
    <BloqueDeReporte
      titulo="Por hora"
      nota={notaDeLaHora(sinHora(filas))}
      icono={Clock}
      tono="bien"
      ancho="mitad"
    >
      <GraficoDeBarras
        datos={horas}
        color={COLOR_DE_REPORTE.ventas}
        limite={24}
        altoDeBarra={26}
        etiqueta="Gráfico por hora"
      />
    </BloqueDeReporte>
  );
}

/** El Mediodía y la Noche, con su ticket y su parte del total. */
export function PorTurno({ filas }: { filas: MomentoLeido[] }) {
  const turnos = porTurnoDeVentas(filas).map((t) => ({
    clave: String(t.turno),
    texto: t.nombre,
    nombre: (
      <span className="leading-tight">
        <span className="block font-semibold text-slate-900">{t.nombre}</span>
        <span className="block text-[11px] font-normal text-slate-400">
          ticket {pesos(t.ticketCentavos)}
        </span>
      </span>
    ),
    cantidad: t.ventas,
    montoCentavos: t.montoCentavos,
    parte: t.parte,
  }));
  return (
    <BloqueDeReporte
      titulo="Por turno"
      nota="El turno de la caja en que entró cada venta."
      icono={SunMoon}
      tono="violeta"
    >
      <TablaDeReparto
        etiqueta="Por turno"
        titulo="Turno"
        tituloDeCantidad="Ventas"
        filas={turnos}
      />
    </BloqueDeReporte>
  );
}
