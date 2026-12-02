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
import { filasDelPeriodo } from '@/lib/reportes/tablaDelPeriodo';
import {
  coloresDeLasFilas,
  GRIS_DE_TORTA,
  rebanadasDelReparto,
  type Rebanada,
} from '@/lib/reportes/torta';
import { GraficoDeBarras, GraficoDeLineas, GraficoDeTorta } from './Graficos';
import { BloqueDeReporte, PaginasDeReporte, VerTodos } from './Partes';
import { TablaPorPeriodo, type TonoDelPeriodo } from './PorPeriodo';
import { TablaDeReparto, type FilaDeReparto } from './Tablas';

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
  /** En torta, con cada fila del color de su tajada (Cobros); si no, en barras. */
  torta?: boolean;
  /** En barras, cada barra y cada fila en su color (Gastos, pedido 158). */
  colorido?: boolean;
};

/** Las filas con el color de su tajada; lo juntado en Otros, en gris. */
function conColores(filas: FilaDeReparto[]) {
  const rebanadas = rebanadasDelReparto(filas);
  const color = new Map(rebanadas.map((r) => [r.clave, r.color]));
  return {
    rebanadas,
    filas: filas.map((f) => ({ ...f, color: color.get(f.clave) ?? GRIS_DE_TORTA })),
  };
}

/** Las filas tal cual o, si el bloque es colorido, cada una con su color. */
function coloreadasDe(p: PropsDeReparto): { rebanadas: Rebanada[]; filas: FilaDeReparto[] } {
  if (p.torta) return conColores(p.filas);
  if (!p.colorido) return { rebanadas: [], filas: p.filas };
  const colores = coloresDeLasFilas(p.filas);
  return { rebanadas: [], filas: p.filas.map((f, i) => ({ ...f, color: colores[i] })) };
}

type PropsDelReparto = { p: PropsDeReparto; rebanadas: Rebanada[]; filas: FilaDeReparto[] };

/** El gráfico de un total repartido: la torta o las barras de los diez primeros. */
function GraficoDelReparto({ p, rebanadas, filas }: PropsDelReparto) {
  const etiqueta = `Gráfico ${p.titulo.toLowerCase()}`;
  if (p.torta) return <GraficoDeTorta rebanadas={rebanadas} etiqueta={etiqueta} />;
  const barras = filas.map((f) => ({ nombre: f.texto, montoCentavos: f.montoCentavos }));
  const colores = p.colorido ? filas.map((f) => f.color ?? p.color) : undefined;
  return <GraficoDeBarras datos={barras} color={p.color} colores={colores} etiqueta={etiqueta} />;
}

/** Un total repartido (por medio, por proveedor): su gráfico y su tabla, las primeras 10. */
export function BloqueDeReparto(p: PropsDeReparto) {
  const abierto = p.donde.periodos.abrir === p.donde.bloque;
  const coloreadas = coloreadasDe(p);
  const { filas, escondidas } = filasDelBloque(coloreadas.filas, abierto);
  return (
    <BloqueDeReporte titulo={p.titulo} nota={p.nota} icono={p.icono} tono={p.tono} ancho={p.ancho}>
      <GraficoDelReparto p={p} rebanadas={coloreadas.rebanadas} filas={coloreadas.filas} />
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
  /** En Ventas, el cartel dice también cuántas ventas hubo. */
  conVentas?: boolean;
};

/** Día a día o mes a mes, en un gráfico de líneas. */
export function GraficoDelPeriodo({
  periodos,
  hoy,
  puntos,
  color,
  tono,
  conVentas,
}: PropsDelGrafico) {
  const escala = escalaDe(periodos.actual);
  return (
    <BloqueDeReporte titulo={tituloDelGrafico(escala)} icono={LineChart} tono={tono}>
      <GraficoDeLineas
        datos={serieDelPeriodo(periodos.actual, puntos, escala, hoy)}
        color={color}
        conVentas={conVentas}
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
  /** Verde en Ventas; rojo en Gastos. */
  tono?: TonoDelPeriodo;
};

const NOTA_DE_VENTAS =
  'La barra mide cada uno contra el que más vendió; el ticket en verde quedó arriba del ticket del período.';

/** Día por día o mes por mes: la tabla principal del apartado, que se pagina. Va al final. */
export function TablaDelPeriodo(p: PropsDeLaTabla) {
  const { ruta, periodos, conVentas = false, tono = 'bien' } = p;
  const escala = escalaDe(periodos.actual);
  const filas = filasDelPeriodo(completarPeriodo(p.puntos, periodos.actual, escala, p.hoy), escala);
  const pagina = paginaDe(filas, periodos.pagina);
  return (
    <BloqueDeReporte
      titulo={escala === 'dia' ? 'Por día' : 'Por mes'}
      nota={conVentas ? NOTA_DE_VENTAS : undefined}
      icono={Table2}
      tono={tono}
    >
      <TablaPorPeriodo filas={pagina.filas} escala={escala} conVentas={conVentas} tono={tono} />
      <PaginasDeReporte
        ruta={ruta}
        periodos={periodos}
        pagina={pagina.pagina}
        paginas={pagina.paginas}
      />
    </BloqueDeReporte>
  );
}
