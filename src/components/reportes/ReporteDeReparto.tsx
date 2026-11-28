import { BarChart3, Table2, Wallet, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Cifra } from '@/components/bento/Cifra';
import { Grilla } from '@/components/bento/Grilla';
import type { Tono } from '@/components/bento/tonos';
import { formatearPesos } from '@/lib/plata';
import type { PeriodosDelReporte } from '@/lib/reportes/periodos';
import { GraficoDeBarras } from './Graficos';
import { BloqueDeReporte, PaginasDeReporte } from './Partes';
import { TablaDeReparto, type FilaDeReparto } from './Tablas';

type Props = {
  ruta: string;
  periodos: PeriodosDelReporte;
  /** Lo que se suma: «Ventas» o «Gastos». */
  etiquetaDelTotal: string;
  totalCentavos: number;
  icono?: LucideIcon;
  tono: Tono;
  color: string;
  barras: { nombre: string; montoCentavos: number }[];
  titulo: string;
  tituloDeCantidad?: string;
  pagina: { filas: FilaDeReparto[]; pagina: number; paginas: number };
  /** Algo más al lado del total, como otra cifra. */
  extra?: ReactNode;
};

/** Un reporte que reparte un total (por producto, categoría, tipo): total, barras y tabla. */
export function ReporteDeReparto(props: Props) {
  const { ruta, periodos, pagina, tono } = props;
  return (
    <Grilla>
      <Cifra
        grande
        ancho={props.extra ? 'mitad' : 'completo'}
        etiqueta={props.etiquetaDelTotal}
        valor={formatearPesos(props.totalCentavos)}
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
      <BloqueDeReporte titulo={`Por ${props.titulo.toLowerCase()}`} icono={Table2} tono="apagado">
        <TablaDeReparto
          etiqueta={`Por ${props.titulo.toLowerCase()}`}
          titulo={props.titulo}
          tituloDeCantidad={props.tituloDeCantidad}
          filas={pagina.filas}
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
