import { BarChart3 } from 'lucide-react';
import type { Metadata } from 'next';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { ReporteDeReparto } from '@/components/reportes/ReporteDeReparto';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { formatearPesos } from '@/lib/plata';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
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
  const { datos } = await exigirPaginaYLeer('admin', (c) => ventasPorProducto(c, periodos.actual));
  const actual = productosDelReporte(datos);
  const pagina = paginaDe(actual, periodos.pagina);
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
        <ReporteDeReparto
          ruta={RUTA}
          periodos={periodos}
          etiquetaDelTotal="Ventas"
          totalCentavos={totalDe(actual)}
          tono="bien"
          color={COLOR_DE_REPORTE.productos}
          barras={actual}
          titulo="Producto"
          pagina={{
            ...pagina,
            filas: pagina.filas.map((fila) => ({
              clave: fila.clave,
              texto: fila.nombre,
              nombre: <Nombre producto={fila} />,
              montoCentavos: fila.montoCentavos,
            })),
          }}
        />
      )}
    </EscenaDeReporte>
  );
}
