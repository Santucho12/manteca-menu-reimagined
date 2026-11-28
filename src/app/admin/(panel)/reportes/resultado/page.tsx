import { BarChart3, PieChart, Receipt, Scale, TrendingDown, TrendingUp } from 'lucide-react';
import type { Metadata } from 'next';
import { Cifra } from '@/components/bento/Cifra';
import { Grilla } from '@/components/bento/Grilla';
import { Aviso } from '@/components/bento/Pildoras';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { GraficoPorMes } from '@/components/reportes/GraficoPorMes';
import { BloqueDeReporte } from '@/components/reportes/Partes';
import { TablaDeReparto } from '@/components/reportes/Tablas';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { formatearPesos } from '@/lib/plata';
import { datosDelResultado } from '@/lib/reportes/consultas';
import { periodosDelReporte, type ParametrosDeReporte } from '@/lib/reportes/periodos';
import {
  muestraMesAMes,
  resultadoPorMes,
  type ResultadoDelPeriodo,
} from '@/lib/reportes/resultado';

export const metadata: Metadata = { title: 'Balance' };

const RUTA = '/admin/reportes/resultado';

type Props = { actual: ResultadoDelPeriodo };

/** Ventas, gastos y lo que queda. */
function Totales({ actual }: Props) {
  const balance = actual.resultadoCentavos;
  return (
    <>
      <Cifra
        grande
        ancho="mitad"
        etiqueta="Balance"
        valor={balance === null ? 'Sin calcular' : formatearPesos(balance)}
        icono={Scale}
        tono={balance !== null && balance < 0 ? 'mal' : 'azul'}
      />
      <Cifra
        etiqueta="Ventas"
        valor={formatearPesos(actual.ventasCentavos)}
        icono={TrendingUp}
        tono="bien"
      />
      <Cifra
        etiqueta="Gastos"
        valor={formatearPesos(actual.gastosCentavos)}
        icono={TrendingDown}
        tono="mal"
      />
    </>
  );
}

/** En qué se fue la plata, categoría por categoría. */
function GastosPorCategoria({ actual }: Props) {
  return (
    <BloqueDeReporte titulo="Gastos por categoría" icono={PieChart} tono="mal">
      <TablaDeReparto
        etiqueta="Gastos por categoría"
        titulo="Categoría"
        filas={actual.categorias.map((c) => ({ ...c, texto: c.nombre }))}
      />
    </BloqueDeReporte>
  );
}

export default async function ReporteDeBalance({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  const hoy = diaEnArgentina(new Date());
  const periodos = periodosDelReporte(await searchParams, hoy);
  const { datos: actual } = await exigirPaginaYLeer('admin', (c) =>
    datosDelResultado(c, periodos.actual),
  );
  return (
    <EscenaDeReporte titulo="Balance" icono={Receipt} ruta={RUTA} periodos={periodos} hoy={hoy}>
      {actual.vacio ? (
        <SinDatos>No hay ventas ni gastos en este período.</SinDatos>
      ) : (
        <div className="space-y-4">
          {actual.resultado.resultadoCentavos === null ? (
            <Aviso tono="naranja" icono={Scale}>
              Sin gastos cargados en el período: el balance no se calcula.
            </Aviso>
          ) : null}
          <Grilla>
            <Totales actual={actual.resultado} />
            {muestraMesAMes(periodos.actual) ? (
              <BloqueDeReporte
                titulo="Mes a mes"
                nota="Ventas, gastos y balance de cada mes."
                icono={BarChart3}
                tono="azul"
              >
                <div className="px-4 pb-4">
                  <GraficoPorMes
                    datos={resultadoPorMes(actual.ventas, actual.gastos)}
                    mesEnCurso={hoy.slice(0, 7)}
                  />
                </div>
              </BloqueDeReporte>
            ) : null}
            {actual.gastos.length ? <GastosPorCategoria actual={actual.resultado} /> : null}
          </Grilla>
        </div>
      )}
    </EscenaDeReporte>
  );
}
