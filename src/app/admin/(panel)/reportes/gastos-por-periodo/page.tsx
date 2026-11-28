import { CalendarDays, LineChart, Table2, Wallet } from 'lucide-react';
import type { Metadata } from 'next';
import { Cifra } from '@/components/bento/Cifra';
import { Grilla } from '@/components/bento/Grilla';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { GraficoDeLineas } from '@/components/reportes/Graficos';
import { BloqueDeReporte, PaginasDeReporte } from '@/components/reportes/Partes';
import { TablaPorPeriodo } from '@/components/reportes/Tablas';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { formatearPesos } from '@/lib/plata';
import {
  completarPeriodo,
  escalaDe,
  serieDelPeriodo,
  tituloDelGrafico,
} from '@/lib/reportes/agrupar';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
import { gastosPorDia } from '@/lib/reportes/consultas';
import { puntosDeGastos, totalDeGastos } from '@/lib/reportes/gastos';
import { paginaDe } from '@/lib/reportes/paginas';
import { periodosDelReporte, type ParametrosDeReporte } from '@/lib/reportes/periodos';

export const metadata: Metadata = { title: 'Gastos por período' };

const RUTA = '/admin/reportes/gastos-por-periodo';

export default async function ReporteDeGastosPorPeriodo({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  const hoy = diaEnArgentina(new Date());
  const periodos = periodosDelReporte(await searchParams, hoy);
  const { datos: actual } = await exigirPaginaYLeer('admin', (c) =>
    gastosPorDia(c, periodos.actual),
  );
  const escala = escalaDe(periodos.actual);
  const pagina = paginaDe(
    completarPeriodo(puntosDeGastos(actual), periodos.actual, escala, hoy),
    periodos.pagina,
  );
  const serie = serieDelPeriodo(periodos.actual, puntosDeGastos(actual), escala, hoy);
  const total = totalDeGastos(actual);
  return (
    <EscenaDeReporte
      titulo="Gastos por período"
      icono={CalendarDays}
      ruta={RUTA}
      periodos={periodos}
      hoy={hoy}
    >
      {actual.length === 0 ? (
        <SinDatos>No hay gastos en este período.</SinDatos>
      ) : (
        <Grilla>
          <Cifra
            etiqueta="Gastos"
            valor={formatearPesos(total)}
            icono={Wallet}
            tono="mal"
            ancho="completo"
          />
          <BloqueDeReporte titulo={tituloDelGrafico(escala)} icono={LineChart} tono="mal">
            <GraficoDeLineas datos={serie} color={COLOR_DE_REPORTE.gastosPorPeriodo} />
          </BloqueDeReporte>
          <BloqueDeReporte
            titulo={escala === 'dia' ? 'Por día' : 'Por mes'}
            icono={Table2}
            tono="apagado"
          >
            <TablaPorPeriodo filas={pagina.filas} escala={escala} />
            <PaginasDeReporte
              ruta={RUTA}
              periodos={periodos}
              pagina={pagina.pagina}
              paginas={pagina.paginas}
            />
          </BloqueDeReporte>
        </Grilla>
      )}
    </EscenaDeReporte>
  );
}
