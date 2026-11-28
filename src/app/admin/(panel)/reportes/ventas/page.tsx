import { Hash, LineChart, Receipt, Table2, TrendingUp, Wallet } from 'lucide-react';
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
import { ventasPorDia } from '@/lib/reportes/consultas';
import { paginaDe } from '@/lib/reportes/paginas';
import { periodosDelReporte, type ParametrosDeReporte } from '@/lib/reportes/periodos';
import { puntosDeVentas, totalesDeVentas, type VentaDelDia } from '@/lib/reportes/ventas';

export const metadata: Metadata = { title: 'Ventas por período' };

const RUTA = '/admin/reportes/ventas';

function Totales({ dias }: { dias: VentaDelDia[] }) {
  const totales = totalesDeVentas(dias);
  return (
    <>
      <Cifra
        grande
        ancho="mitad"
        etiqueta="Ventas"
        valor={formatearPesos(totales.montoCentavos)}
        icono={Wallet}
        tono="bien"
      />
      <Cifra
        etiqueta="Cantidad de ventas"
        valor={String(totales.ventas)}
        icono={Hash}
        tono="violeta"
      />
      <Cifra
        etiqueta="Ticket promedio"
        valor={formatearPesos(totales.ticketCentavos ?? 0)}
        icono={Receipt}
        tono="azul"
      />
    </>
  );
}

export default async function ReporteDeVentas({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  const hoy = diaEnArgentina(new Date());
  const periodos = periodosDelReporte(await searchParams, hoy);
  const { datos: actual } = await exigirPaginaYLeer('admin', (c) =>
    ventasPorDia(c, periodos.actual),
  );
  const escala = escalaDe(periodos.actual);
  const pagina = paginaDe(
    completarPeriodo(puntosDeVentas(actual), periodos.actual, escala, hoy),
    periodos.pagina,
  );
  const serie = serieDelPeriodo(periodos.actual, puntosDeVentas(actual), escala, hoy);
  return (
    <EscenaDeReporte
      titulo="Ventas por período"
      icono={TrendingUp}
      ruta={RUTA}
      periodos={periodos}
      hoy={hoy}
    >
      {actual.length === 0 ? (
        <SinDatos>No hay ventas en este período.</SinDatos>
      ) : (
        <Grilla>
          <Totales dias={actual} />
          <BloqueDeReporte titulo={tituloDelGrafico(escala)} icono={LineChart} tono="bien">
            <GraficoDeLineas datos={serie} color={COLOR_DE_REPORTE.ventas} />
          </BloqueDeReporte>
          <BloqueDeReporte
            titulo={escala === 'dia' ? 'Por día' : 'Por mes'}
            icono={Table2}
            tono="apagado"
          >
            <TablaPorPeriodo filas={pagina.filas} escala={escala} conVentas />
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
