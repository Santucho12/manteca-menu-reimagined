import { Hash, Receipt, TrendingUp, Wallet } from 'lucide-react';
import type { Metadata } from 'next';
import { Cifra } from '@/components/bento/Cifra';
import { Grilla } from '@/components/bento/Grilla';
import { GraficoDelPeriodo, TablaDelPeriodo } from '@/components/reportes/Bloques';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { PorDiaDeLaSemana, PorHora, PorTurno } from '@/components/reportes/Momentos';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { formatearPesos } from '@/lib/plata';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
import { ventasPorDia, ventasPorMomento } from '@/lib/reportes/consultas';
import { periodosDelReporte, type ParametrosDeReporte } from '@/lib/reportes/periodos';
import { puntosDeVentas, totalesDeVentas, type VentaDelDia } from '@/lib/reportes/ventas';

export const metadata: Metadata = { title: 'Ventas' };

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
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([ventasPorDia(c, periodos.actual), ventasPorMomento(c, periodos.actual)]),
  );
  const [dias, momentos] = datos;
  return (
    <EscenaDeReporte titulo="Ventas" icono={TrendingUp} ruta={RUTA} periodos={periodos} hoy={hoy}>
      {dias.length === 0 ? (
        <SinDatos>No hay ventas en este período.</SinDatos>
      ) : (
        <Grilla>
          <Totales dias={dias} />
          <GraficoDelPeriodo
            periodos={periodos}
            hoy={hoy}
            puntos={puntosDeVentas(dias)}
            color={COLOR_DE_REPORTE.ventas}
            tono="bien"
            conVentas
          />
          <PorDiaDeLaSemana filas={momentos} diasConVentas={dias.map((d) => d.dia)} />
          <PorHora filas={momentos} />
          <PorTurno filas={momentos} />
          <TablaDelPeriodo
            ruta={RUTA}
            periodos={periodos}
            hoy={hoy}
            puntos={puntosDeVentas(dias)}
            conVentas
          />
        </Grilla>
      )}
    </EscenaDeReporte>
  );
}
