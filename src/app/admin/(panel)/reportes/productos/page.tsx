import { BarChart3 } from 'lucide-react';
import type { Metadata } from 'next';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { ReporteComparado } from '@/components/reportes/ReporteComparado';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { formatearPesos } from '@/lib/plata';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
import { compararFilas } from '@/lib/reportes/comparacion';
import { ventasPorProducto } from '@/lib/reportes/consultas';
import { paginaDe } from '@/lib/reportes/paginas';
import { periodosDelReporte, type ParametrosDeReporte } from '@/lib/reportes/periodos';
import { productosDelReporte, type ProductoDelReporte } from '@/lib/reportes/ventas';
import { cantidadParaMostrar } from '@/lib/ventas/renglones';

export const metadata: Metadata = { title: 'Ventas por producto' };

const RUTA = '/admin/reportes/productos';
const totalDe = (productos: ProductoDelReporte[]) =>
  productos.reduce((suma, p) => suma + p.montoCentavos, 0);

/** El producto y, debajo, cuánto se vendió de cada forma. */
function Nombre({ producto }: { producto: ProductoDelReporte }) {
  return (
    <span className="min-w-0 leading-tight">
      <span className="block font-semibold text-slate-900">{producto.nombre}</span>
      <span className="block text-[11px] font-normal text-slate-400">
        {producto.presentaciones
          .map(
            (p) =>
              `${cantidadParaMostrar(p.cantidad)} × ${p.nombre || 'Sin presentación'} · ${formatearPesos(p.montoCentavos)}`,
          )
          .join(' · ')}
      </span>
    </span>
  );
}

export default async function ReporteDeProductos({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  const hoy = diaEnArgentina(new Date());
  const periodos = periodosDelReporte(await searchParams, hoy);
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([
      ventasPorProducto(c, periodos.actual),
      ventasPorProducto(c, periodos.comparacion),
    ]),
  );
  const actual = productosDelReporte(datos[0]);
  const anterior = productosDelReporte(datos[1]);
  const comparadas = compararFilas(
    actual,
    anterior,
    (p) => p.clave,
    (p) => p.montoCentavos,
  );
  const pagina = paginaDe(comparadas, periodos.pagina);
  return (
    <EscenaDeReporte
      titulo="Ventas por producto"
      icono={BarChart3}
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
          tono="bien"
          color={COLOR_DE_REPORTE.productos}
          barras={actual}
          titulo="Producto"
          pagina={{
            ...pagina,
            filas: pagina.filas.map(({ fila, variacion }) => ({
              clave: fila.clave,
              nombre: <Nombre producto={fila} />,
              montoCentavos: fila.montoCentavos,
              variacion,
            })),
          }}
        />
      )}
    </EscenaDeReporte>
  );
}
