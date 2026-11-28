import { Layers } from 'lucide-react';
import type { Metadata } from 'next';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { ReporteDeReparto } from '@/components/reportes/ReporteDeReparto';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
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
  const { datos } = await exigirPaginaYLeer('admin', (c) => ventasPorCategoria(c, periodos.actual));
  const actual = categoriasDelReporte(datos);
  const pagina = paginaDe(actual, periodos.pagina);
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
        <ReporteDeReparto
          ruta={RUTA}
          periodos={periodos}
          etiquetaDelTotal="Ventas"
          totalCentavos={totalDe(actual)}
          tono="violeta"
          color={COLOR_DE_REPORTE.categorias}
          barras={actual}
          titulo="Categoría"
          tituloDeCantidad="Ventas que la incluyen"
          pagina={{
            ...pagina,
            filas: pagina.filas.map((fila) => ({
              clave: fila.clave,
              texto: fila.nombre,
              cantidad: fila.ventas,
              montoCentavos: fila.montoCentavos,
            })),
          }}
        />
      )}
    </EscenaDeReporte>
  );
}
