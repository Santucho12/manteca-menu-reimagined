import { Store } from 'lucide-react';
import type { Metadata } from 'next';
import { Chip } from '@/components/bento/Pildoras';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { ReporteDeReparto } from '@/components/reportes/ReporteDeReparto';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
import { ventasPorTipo } from '@/lib/reportes/consultas';
import { paginaDe } from '@/lib/reportes/paginas';
import { periodosDelReporte, type ParametrosDeReporte } from '@/lib/reportes/periodos';
import { parteDelTotal, tiposDelReporte, type TipoDelReporte } from '@/lib/reportes/ventas';

export const metadata: Metadata = { title: 'Ventas por tipo de venta' };

const RUTA = '/admin/reportes/tipos';
const totalDe = (filas: TipoDelReporte[]) => filas.reduce((s, f) => s + f.montoCentavos, 0);

/** El tipo con la parte del total que se llevó. */
function ConParte({ nombre, parte }: { nombre: string; parte: number | null }) {
  return (
    <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
      {parte === null ? null : <Chip tono="naranja">{parte} %</Chip>}
      <span>{nombre}</span>
    </span>
  );
}

export default async function ReporteDeTipos({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  const hoy = diaEnArgentina(new Date());
  const periodos = periodosDelReporte(await searchParams, hoy);
  const { datos } = await exigirPaginaYLeer('admin', (c) => ventasPorTipo(c, periodos.actual));
  const actual = tiposDelReporte(datos);
  const total = totalDe(actual);
  const pagina = paginaDe(actual, periodos.pagina);
  return (
    <EscenaDeReporte
      titulo="Ventas por tipo de venta"
      icono={Store}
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
          totalCentavos={total}
          tono="naranja"
          color={COLOR_DE_REPORTE.tipos}
          barras={actual}
          titulo="Tipo de venta"
          tituloDeCantidad="Ventas"
          pagina={{
            ...pagina,
            filas: pagina.filas.map((fila) => ({
              clave: fila.clave,
              texto: fila.nombre,
              nombre: (
                <ConParte nombre={fila.nombre} parte={parteDelTotal(fila.montoCentavos, total)} />
              ),
              cantidad: fila.ventas,
              montoCentavos: fila.montoCentavos,
            })),
          }}
        />
      )}
    </EscenaDeReporte>
  );
}
