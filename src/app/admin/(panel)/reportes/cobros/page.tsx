import { CreditCard, Store, Wallet } from 'lucide-react';
import type { Metadata } from 'next';
import { Cifra } from '@/components/bento/Cifra';
import { Grilla } from '@/components/bento/Grilla';
import { BloqueDeReparto } from '@/components/reportes/Bloques';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { formatearPesos } from '@/lib/plata';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
import { ventasPorMedio, ventasPorTipo } from '@/lib/reportes/consultas';
import { mediosDelReporte } from '@/lib/reportes/medios';
import { periodosDelReporte, type ParametrosDeReporte } from '@/lib/reportes/periodos';
import { parteDelTotal, tiposDelReporte } from '@/lib/reportes/ventas';

export const metadata: Metadata = { title: 'Cobros' };

const RUTA = '/admin/reportes/cobros';

export default async function ReporteDeCobros({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  const hoy = diaEnArgentina(new Date());
  const periodos = periodosDelReporte(await searchParams, hoy);
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    Promise.all([ventasPorMedio(c, periodos.actual), ventasPorTipo(c, periodos.actual)]),
  );
  const medios = mediosDelReporte(datos[0]);
  const tipos = tiposDelReporte(datos[1]);
  const total = medios.reduce((s, m) => s + m.montoCentavos, 0);
  const donde = (bloque: string) => ({ ruta: RUTA, periodos, bloque });
  return (
    <EscenaDeReporte titulo="Cobros" icono={CreditCard} ruta={RUTA} periodos={periodos} hoy={hoy}>
      {medios.length === 0 ? (
        <SinDatos>No hay ventas en este período.</SinDatos>
      ) : (
        <Grilla>
          <Cifra
            grande
            ancho="completo"
            etiqueta="Ventas"
            valor={formatearPesos(total)}
            icono={Wallet}
            tono="bien"
          />
          <BloqueDeReparto
            titulo="Por medio de pago"
            nota="Una venta pagada con dos medios suma a cada uno lo suyo y cuenta como venta en los dos."
            icono={CreditCard}
            tono="violeta"
            color={COLOR_DE_REPORTE.categorias}
            ancho="mitad"
            tituloDeFila="Medio"
            tituloDeCantidad="Ventas"
            filas={medios.map((m) => ({ ...m, texto: m.nombre, cantidad: m.ventas }))}
            donde={donde('medios')}
          />
          <BloqueDeReparto
            titulo="Por tipo de venta"
            nota="El mostrador y lo que se carga a mano: encargos, comercios y los demás."
            icono={Store}
            tono="naranja"
            color={COLOR_DE_REPORTE.tipos}
            ancho="mitad"
            tituloDeFila="Tipo de venta"
            tituloDeCantidad="Ventas"
            filas={tipos.map((t) => ({
              clave: t.clave,
              texto: t.nombre,
              cantidad: t.ventas,
              montoCentavos: t.montoCentavos,
              parte: parteDelTotal(t.montoCentavos, total),
            }))}
            donde={donde('tipos')}
          />
        </Grilla>
      )}
    </EscenaDeReporte>
  );
}
