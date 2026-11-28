import { Hash, PieChart, Truck, Wallet } from 'lucide-react';
import type { Metadata } from 'next';
import { Cifra } from '@/components/bento/Cifra';
import { Grilla } from '@/components/bento/Grilla';
import { BloqueDeReparto, GraficoDelPeriodo, TablaDelPeriodo } from '@/components/reportes/Bloques';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { formatearPesos } from '@/lib/plata';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
import { gastosPorDia, gastosPorProveedor } from '@/lib/reportes/consultas';
import { gastosPorCategoria, puntosDeGastos, totalDeGastos } from '@/lib/reportes/gastos';
import { periodosDelReporte, type ParametrosDeReporte } from '@/lib/reportes/periodos';
import { proveedoresDelReporte } from '@/lib/reportes/proveedores';
import { parteDelTotal } from '@/lib/reportes/ventas';

export const metadata: Metadata = { title: 'Gastos' };

const RUTA = '/admin/reportes/gastos';

export default async function ReporteDeGastos({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  const hoy = diaEnArgentina(new Date());
  const periodos = periodosDelReporte(await searchParams, hoy);
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([gastosPorDia(c, periodos.actual), gastosPorProveedor(c, periodos.actual)]),
  );
  const [dias, deProveedores] = datos;
  const total = totalDeGastos(dias);
  const proveedores = proveedoresDelReporte(deProveedores);
  const cargados = proveedores.reduce((s, p) => s + p.gastos, 0);
  const donde = (bloque: string) => ({ ruta: RUTA, periodos, bloque });
  return (
    <EscenaDeReporte titulo="Gastos" icono={PieChart} ruta={RUTA} periodos={periodos} hoy={hoy}>
      {dias.length === 0 ? (
        <SinDatos>No hay gastos en este período.</SinDatos>
      ) : (
        <Grilla>
          <Cifra
            grande
            ancho="dosTercios"
            etiqueta="Gastos"
            valor={formatearPesos(total)}
            icono={Wallet}
            tono="mal"
          />
          <Cifra ancho="tercio" etiqueta="Gastos cargados" valor={String(cargados)} icono={Hash} />
          <GraficoDelPeriodo
            periodos={periodos}
            hoy={hoy}
            puntos={puntosDeGastos(dias)}
            color={COLOR_DE_REPORTE.gastos}
            tono="mal"
          />
          <BloqueDeReparto
            titulo="Por categoría"
            nota="En qué se fue la plata."
            icono={PieChart}
            tono="mal"
            color={COLOR_DE_REPORTE.gastos}
            ancho="mitad"
            tituloDeFila="Categoría"
            filas={gastosPorCategoria(dias).map((c) => ({
              clave: c.clave,
              texto: c.nombre,
              montoCentavos: c.montoCentavos,
              parte: parteDelTotal(c.montoCentavos, total),
            }))}
            donde={donde('categorias')}
          />
          <BloqueDeReparto
            titulo="Por proveedor"
            nota="A quién se le pagó, de mayor a menor; sin proveedor, al final."
            icono={Truck}
            tono="violeta"
            color={COLOR_DE_REPORTE.categorias}
            ancho="mitad"
            tituloDeFila="Proveedor"
            tituloDeCantidad="Gastos"
            filas={proveedores.map((p) => ({ ...p, texto: p.nombre, cantidad: p.gastos }))}
            donde={donde('proveedores')}
          />
          <TablaDelPeriodo
            ruta={RUTA}
            periodos={periodos}
            hoy={hoy}
            puntos={puntosDeGastos(dias)}
          />
        </Grilla>
      )}
    </EscenaDeReporte>
  );
}
