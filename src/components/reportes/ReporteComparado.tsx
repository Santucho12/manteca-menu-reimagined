import { BarChart3, Table2, Wallet, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Cifra } from '@/components/bento/Cifra';
import { Grilla } from '@/components/bento/Grilla';
import type { Tono } from '@/components/bento/tonos';
import { formatearPesos } from '@/lib/plata';
import { textoDeVariacion, variacion } from '@/lib/reportes/comparacion';
import type { PeriodosDelReporte } from '@/lib/reportes/periodos';
import { GraficoDeBarras } from './Graficos';
import { BloqueDeReporte, PaginasDeReporte } from './Partes';
import { TablaComparada, type FilaComparada } from './Tablas';

type Props = {
  ruta: string;
  periodos: PeriodosDelReporte;
  /** Lo que se suma: «Ventas» o «Gastos». */
  etiquetaDelTotal: string;
  totalCentavos: number;
  anteriorCentavos: number | null;
  icono?: LucideIcon;
  tono: Tono;
  color: string;
  barras: { nombre: string; montoCentavos: number }[];
  titulo: string;
  tituloDeCantidad?: string;
  pagina: { filas: FilaComparada[]; pagina: number; paginas: number };
  /** En los gastos, gastar más es peor: la variación va en rojo al subir. */
  subirEsBueno?: boolean;
  /** Algo más al lado del total, como otra cifra. */
  extra?: ReactNode;
};

/** Un reporte que reparte un total (por producto, categoría, tipo): total, barras y tabla comparada. */
export function ReporteComparado(props: Props) {
  const { ruta, periodos, pagina, tono, subirEsBueno = true } = props;
  return (
    <Grilla>
      <Cifra
        grande
        ancho={props.extra ? 'mitad' : 'completo'}
        etiqueta={props.etiquetaDelTotal}
        valor={formatearPesos(props.totalCentavos)}
        nota={textoDeVariacion(variacion(props.totalCentavos, props.anteriorCentavos))}
        icono={props.icono ?? Wallet}
        tono={tono}
      />
      {props.extra}
      <BloqueDeReporte
        titulo="Los diez primeros"
        nota="De mayor a menor."
        icono={BarChart3}
        tono={tono}
      >
        <GraficoDeBarras datos={props.barras} color={props.color} />
      </BloqueDeReporte>
      <BloqueDeReporte
        titulo={`Por ${props.titulo.toLowerCase()}`}
        nota="Contra el período de comparación."
        icono={Table2}
        tono="apagado"
      >
        <TablaComparada
          etiqueta={`Por ${props.titulo.toLowerCase()}`}
          titulo={props.titulo}
          tituloDeCantidad={props.tituloDeCantidad}
          filas={pagina.filas}
          subirEsBueno={subirEsBueno}
        />
        <PaginasDeReporte
          ruta={ruta}
          periodos={periodos}
          pagina={pagina.pagina}
          paginas={pagina.paginas}
        />
      </BloqueDeReporte>
    </Grilla>
  );
}
