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
import { agrupar, escalaDe, serieSuperpuesta } from '@/lib/reportes/agrupar';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
import { textoDeVariacion, variacion } from '@/lib/reportes/comparacion';
import { ventasPorDia } from '@/lib/reportes/consultas';
import { paginaDe } from '@/lib/reportes/paginas';
import { periodosDelReporte, type ParametrosDeReporte } from '@/lib/reportes/periodos';
import { puntosDeVentas, totalesDeVentas, type VentaDelDia } from '@/lib/reportes/ventas';

export const metadata: Metadata = { title: 'Ventas por período' };

const RUTA = '/admin/reportes/ventas';

function Totales({ actual, anterior }: { actual: VentaDelDia[]; anterior: VentaDelDia[] }) {
  const a = totalesDeVentas(actual);
  const b = anterior.length ? totalesDeVentas(anterior) : null;
  return (
    <>
      <Cifra
        grande
        ancho="mitad"
        etiqueta="Ventas"
        valor={formatearPesos(a.montoCentavos)}
        nota={textoDeVariacion(variacion(a.montoCentavos, b?.montoCentavos ?? null))}
        icono={Wallet}
        tono="bien"
      />
      <Cifra
        etiqueta="Cantidad de ventas"
        valor={String(a.ventas)}
        nota={b ? `Antes: ${b.ventas}` : undefined}
        icono={Hash}
        tono="violeta"
      />
      <Cifra
        etiqueta="Ticket promedio"
        valor={formatearPesos(a.ticketCentavos ?? 0)}
        nota={textoDeVariacion(variacion(a.ticketCentavos ?? 0, b?.ticketCentavos ?? null))}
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
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([ventasPorDia(c, periodos.actual), ventasPorDia(c, periodos.comparacion)]),
  );
  const [actual, anterior] = datos;
  const escala = escalaDe(periodos.actual);
  const pagina = paginaDe(agrupar(puntosDeVentas(actual), escala), periodos.pagina);
  const serie = serieSuperpuesta(
    { periodo: periodos.actual, puntos: puntosDeVentas(actual) },
    { periodo: periodos.comparacion, puntos: puntosDeVentas(anterior) },
    escala,
    hoy,
  );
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
          <Totales actual={actual} anterior={anterior} />
          <BloqueDeReporte
            titulo="Día a día"
            nota="La línea punteada es el período de comparación."
            icono={LineChart}
            tono="bien"
          >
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
