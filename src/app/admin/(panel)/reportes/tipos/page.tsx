import { Store } from 'lucide-react';
import type { Metadata } from 'next';
import { Chip } from '@/components/bento/Pildoras';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { ReporteComparado } from '@/components/reportes/ReporteComparado';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
import { compararFilas } from '@/lib/reportes/comparacion';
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
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([ventasPorTipo(c, periodos.actual), ventasPorTipo(c, periodos.comparacion)]),
  );
  const actual = tiposDelReporte(datos[0]);
  const anterior = tiposDelReporte(datos[1]);
  const total = totalDe(actual);
  const pagina = paginaDe(
    compararFilas(
      actual,
      anterior,
      (t) => t.clave,
      (t) => t.montoCentavos,
    ),
    periodos.pagina,
  );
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
        <ReporteComparado
          ruta={RUTA}
          periodos={periodos}
          etiquetaDelTotal="Ventas"
          totalCentavos={total}
          anteriorCentavos={anterior.length ? totalDe(anterior) : null}
          tono="naranja"
          color={COLOR_DE_REPORTE.tipos}
          barras={actual}
          titulo="Tipo de venta"
          tituloDeCantidad="Ventas"
          pagina={{
            ...pagina,
            filas: pagina.filas.map(({ fila, variacion }) => ({
              clave: fila.clave,
              nombre: (
                <ConParte nombre={fila.nombre} parte={parteDelTotal(fila.montoCentavos, total)} />
              ),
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
