import { PieChart } from 'lucide-react';
import type { Metadata } from 'next';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { ReporteComparado } from '@/components/reportes/ReporteComparado';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
import { compararFilas } from '@/lib/reportes/comparacion';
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
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([gastosPorDia(c, periodos.actual), gastosPorDia(c, periodos.comparacion)]),
  );
  const [actual, anterior] = datos;
  const categorias = gastosPorCategoria(actual);
  const pagina = paginaDe(
    compararFilas(
      categorias,
      gastosPorCategoria(anterior),
      (c) => c.clave,
      (c) => c.montoCentavos,
    ),
    periodos.pagina,
  );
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
        <ReporteComparado
          ruta={RUTA}
          periodos={periodos}
          etiquetaDelTotal="Gastos"
          totalCentavos={totalDeGastos(actual)}
          anteriorCentavos={anterior.length ? totalDeGastos(anterior) : null}
          tono="mal"
          color={COLOR_DE_REPORTE.gastos}
          barras={categorias}
          titulo="Categoría"
          subirEsBueno={false}
          pagina={{
            ...pagina,
            filas: pagina.filas.map(({ fila, variacion }) => ({ ...fila, variacion })),
          }}
        />
      )}
    </EscenaDeReporte>
  );
}
