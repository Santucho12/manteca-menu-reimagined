import { PieChart } from 'lucide-react';
import type { Metadata } from 'next';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { ReporteDeReparto } from '@/components/reportes/ReporteDeReparto';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
import { gastosPorDia } from '@/lib/reportes/consultas';
import { gastosPorCategoria, totalDeGastos } from '@/lib/reportes/gastos';
import { paginaDe } from '@/lib/reportes/paginas';
import { periodosDelReporte, type ParametrosDeReporte } from '@/lib/reportes/periodos';

export const metadata: Metadata = { title: 'Gastos por categoría' };

const RUTA = '/admin/reportes/gastos';

export default async function ReporteDeGastos({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  const hoy = diaEnArgentina(new Date());
  const periodos = periodosDelReporte(await searchParams, hoy);
  const { datos: actual } = await exigirPaginaYLeer('admin', (c) =>
    gastosPorDia(c, periodos.actual),
  );
  const categorias = gastosPorCategoria(actual);
  const pagina = paginaDe(categorias, periodos.pagina);
  return (
    <EscenaDeReporte
      titulo="Gastos por categoría"
      icono={PieChart}
      ruta={RUTA}
      periodos={periodos}
      hoy={hoy}
    >
      {actual.length === 0 ? (
        <SinDatos>No hay gastos en este período.</SinDatos>
      ) : (
        <ReporteDeReparto
          ruta={RUTA}
          periodos={periodos}
          etiquetaDelTotal="Gastos"
          totalCentavos={totalDeGastos(actual)}
          tono="mal"
          color={COLOR_DE_REPORTE.gastos}
          barras={categorias}
          titulo="Categoría"
          pagina={{
            ...pagina,
            filas: pagina.filas.map((fila) => ({ ...fila, texto: fila.nombre })),
          }}
        />
      )}
    </EscenaDeReporte>
  );
}
