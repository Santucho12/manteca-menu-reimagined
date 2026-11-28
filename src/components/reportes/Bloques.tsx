import { LineChart, Table2, type LucideIcon } from 'lucide-react';
import type { Tono } from '@/components/bento/tonos';
import type { Ancho } from '@/components/bento/Grilla';
import {
  completarPeriodo,
  escalaDe,
  serieDelPeriodo,
  tituloDelGrafico,
  type Punto,
} from '@/lib/reportes/agrupar';
import { filasDelBloque } from '@/lib/reportes/bloques';
import { paginaDe } from '@/lib/reportes/paginas';
import type { PeriodosDelReporte } from '@/lib/reportes/periodos';
import { GraficoDeBarras, GraficoDeLineas } from './Graficos';
import { BloqueDeReporte, PaginasDeReporte, VerTodos } from './Partes';
import { TablaDeReparto, TablaPorPeriodo, type FilaDeReparto } from './Tablas';

/** Dónde vive el bloque: su apartado, el período y su nombre en la dirección para abrirlo. */
export type DondeDelBloque = {
  ruta: string;
  periodos: PeriodosDelReporte;
  bloque: string;
  extra?: Record<string, string>;
};

type PropsDeReparto = {
  titulo: string;
  nota?: string;
  icono: LucideIcon;
  tono: Tono;
  color: string;
  ancho?: Ancho;
  tituloDeFila: string;
  tituloDeCantidad?: string;
  filas: FilaDeReparto[];
  donde: DondeDelBloque;
};

/** Un total repartido (por medio, por proveedor): sus barras y su tabla, las primeras 10. */
export function BloqueDeReparto(p: PropsDeReparto) {
  const abierto = p.donde.periodos.abrir === p.donde.bloque;
  const { filas, escondidas } = filasDelBloque(p.filas, abierto);
  const barras = p.filas.map((f) => ({ nombre: f.texto, montoCentavos: f.montoCentavos }));
  return (
    <BloqueDeReporte titulo={p.titulo} nota={p.nota} icono={p.icono} tono={p.tono} ancho={p.ancho}>
      <GraficoDeBarras
        datos={barras}
        color={p.color}
        etiqueta={`Gráfico ${p.titulo.toLowerCase()}`}
      />
      <TablaDeReparto
        etiqueta={p.titulo}
        titulo={p.tituloDeFila}
        tituloDeCantidad={p.tituloDeCantidad}
        filas={filas}
      />
      <VerTodos {...p.donde} escondidas={escondidas} total={p.filas.length} />
    </BloqueDeReporte>
  );
}

type PropsDelGrafico = {
  periodos: PeriodosDelReporte;
  hoy: string;
  puntos: Punto[];
  color: string;
  tono: Tono;
};

/** Día a día o mes a mes, en un gráfico de líneas. */
export function GraficoDelPeriodo({ periodos, hoy, puntos, color, tono }: PropsDelGrafico) {
  const escala = escalaDe(periodos.actual);
  return (
    <BloqueDeReporte titulo={tituloDelGrafico(escala)} icono={LineChart} tono={tono}>
      <GraficoDeLineas
        datos={serieDelPeriodo(periodos.actual, puntos, escala, hoy)}
        color={color}
      />
    </BloqueDeReporte>
  );
}

type PropsDeLaTabla = {
  ruta: string;
  periodos: PeriodosDelReporte;
  hoy: string;
  puntos: Punto[];
  conVentas?: boolean;
};

/** Día por día o mes por mes: la tabla principal del apartado, que se pagina. Va al final. */
export function TablaDelPeriodo({ ruta, periodos, hoy, puntos, conVentas }: PropsDeLaTabla) {
  const escala = escalaDe(periodos.actual);
  const pagina = paginaDe(completarPeriodo(puntos, periodos.actual, escala, hoy), periodos.pagina);
  return (
    <BloqueDeReporte
      titulo={escala === 'dia' ? 'Por día' : 'Por mes'}
      icono={Table2}
      tono="apagado"
    >
      <TablaPorPeriodo filas={pagina.filas} escala={escala} conVentas={conVentas} />
      <PaginasDeReporte
        ruta={ruta}
        periodos={periodos}
        pagina={pagina.pagina}
        paginas={pagina.paginas}
      />
    </BloqueDeReporte>
  );
}
