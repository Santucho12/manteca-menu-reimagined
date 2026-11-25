import { BarChart3, PieChart, Receipt, Scale, TrendingDown, TrendingUp } from 'lucide-react';
import type { Metadata } from 'next';
import { Cifra } from '@/components/bento/Cifra';
import { Grilla } from '@/components/bento/Grilla';
import { Aviso } from '@/components/bento/Pildoras';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { GraficoPorMes } from '@/components/reportes/GraficoPorMes';
import { BloqueDeReporte } from '@/components/reportes/Partes';
import { TablaComparada } from '@/components/reportes/Tablas';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { formatearPesos } from '@/lib/plata';
import { compararFilas, textoDeVariacion } from '@/lib/reportes/comparacion';
import { datosDelResultado } from '@/lib/reportes/consultas';
import { periodosDelReporte, type ParametrosDeReporte } from '@/lib/reportes/periodos';
import {
  comparacionDelResultado,
  resultadoPorMes,
  type ResultadoDelPeriodo,
} from '@/lib/reportes/resultado';

export const metadata: Metadata = { title: 'Balance' };

const RUTA = '/admin/reportes/resultado';

type Props = { actual: ResultadoDelPeriodo; anterior: ResultadoDelPeriodo | null };

/** Ventas, gastos y lo que queda, cada uno contra la comparación. */
function Totales({ actual, anterior }: Props) {
  const c = comparacionDelResultado(actual, anterior);
  const balance = actual.resultadoCentavos;
  return (
    <>
      <Cifra
        grande
        ancho="mitad"
        etiqueta="Balance"
        valor={balance === null ? 'Sin calcular' : formatearPesos(balance)}
        nota={textoDeVariacion(c.resultado)}
        icono={Scale}
        tono={balance !== null && balance < 0 ? 'mal' : 'azul'}
      />
      <Cifra
        etiqueta="Ventas"
        valor={formatearPesos(actual.ventasCentavos)}
        nota={textoDeVariacion(c.ventas)}
        icono={TrendingUp}
        tono="bien"
      />
      <Cifra
        etiqueta="Gastos"
        valor={formatearPesos(actual.gastosCentavos)}
        nota={textoDeVariacion(c.gastos)}
        icono={TrendingDown}
        tono="mal"
      />
    </>
  );
}

/** En qué se fue la plata, categoría por categoría, contra la comparación. */
function GastosPorCategoria({ actual, anterior }: Props) {
  const filas = compararFilas(
    actual.categorias,
    anterior?.categorias ?? null,
    (c) => c.clave,
    (c) => c.montoCentavos,
  );
  return (
    <BloqueDeReporte
      titulo="Gastos por categoría"
      nota="Contra el período de comparación."
      icono={PieChart}
      tono="mal"
    >
      <TablaComparada
        etiqueta="Gastos por categoría"
        titulo="Categoría"
        subirEsBueno={false}
        filas={filas.map(({ fila, variacion }) => ({ ...fila, variacion }))}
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
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([
      datosDelResultado(c, periodos.actual),
      datosDelResultado(c, periodos.comparacion),
    ]),
  );
  const [actual, anterior] = datos;
  const otro = anterior.vacio ? null : anterior.resultado;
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
            <Totales actual={actual.resultado} anterior={otro} />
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
            {actual.gastos.length ? (
              <GastosPorCategoria actual={actual.resultado} anterior={otro} />
            ) : null}
          </Grilla>
        </div>
      )}
    </EscenaDeReporte>
  );
}
