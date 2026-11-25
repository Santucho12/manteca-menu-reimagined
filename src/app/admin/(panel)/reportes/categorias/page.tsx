import { Layers } from 'lucide-react';
import type { Metadata } from 'next';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { ReporteComparado } from '@/components/reportes/ReporteComparado';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
import { compararFilas } from '@/lib/reportes/comparacion';
import { ventasPorCategoria } from '@/lib/reportes/consultas';
import { paginaDe } from '@/lib/reportes/paginas';
import { periodosDelReporte, type ParametrosDeReporte } from '@/lib/reportes/periodos';
import { categoriasDelReporte, type CategoriaDelReporte } from '@/lib/reportes/ventas';

export const metadata: Metadata = { title: 'Ventas por categoría' };

const RUTA = '/admin/reportes/categorias';
const totalDe = (filas: CategoriaDelReporte[]) => filas.reduce((s, f) => s + f.montoCentavos, 0);

export default async function ReporteDeCategorias({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  const hoy = diaEnArgentina(new Date());
  const periodos = periodosDelReporte(await searchParams, hoy);
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([
      ventasPorCategoria(c, periodos.actual),
      ventasPorCategoria(c, periodos.comparacion),
    ]),
  );
  const actual = categoriasDelReporte(datos[0]);
  const anterior = categoriasDelReporte(datos[1]);
  const pagina = paginaDe(
    compararFilas(
      actual,
      anterior,
      (c) => c.clave,
      (c) => c.montoCentavos,
    ),
    periodos.pagina,
  );
  return (
    <EscenaDeReporte
      titulo="Ventas por categoría"
      icono={Layers}
      ruta={RUTA}
      periodos={periodos}
      hoy={hoy}
    >
      {actual.length === 0 ? (
        <SinDatos>No hay ventas en este período.</SinDatos>
      ) : (
        <ReporteComparado
          ruta={RUTA}
          periodos={periodos}
          etiquetaDelTotal="Ventas"
          totalCentavos={totalDe(actual)}
          anteriorCentavos={anterior.length ? totalDe(anterior) : null}
          tono="violeta"
          color={COLOR_DE_REPORTE.categorias}
          barras={actual}
          titulo="Categoría"
          tituloDeCantidad="Ventas"
          pagina={{
            ...pagina,
            filas: pagina.filas.map(({ fila, variacion }) => ({
              clave: fila.clave,
              nombre: fila.nombre,
              cantidad: fila.ventas,
              montoCentavos: fila.montoCentavos,
              variacion,
            })),
          }}
        />
      )}
    </EscenaDeReporte>
  );
}
