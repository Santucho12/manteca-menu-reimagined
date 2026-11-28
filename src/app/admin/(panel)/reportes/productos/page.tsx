import { BarChart3, CircleAlert, Coins, Package, Wallet } from 'lucide-react';
import type { Metadata } from 'next';
import { Cifra } from '@/components/bento/Cifra';
import { Grilla } from '@/components/bento/Grilla';
import { Aviso } from '@/components/bento/Pildoras';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { SinVentas, VistaDeProductos } from '@/components/reportes/Productos';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { formatearPesos } from '@/lib/plata';
import {
  gananciaPorProducto,
  productosSinVentas,
  ventasPorCategoria,
  ventasPorProducto,
} from '@/lib/reportes/consultas';
import { periodosDelReporte, type ParametrosDeReporte } from '@/lib/reportes/periodos';
import {
  categoriasConGanancia,
  productosConGanancia,
  totalesDeProductos,
} from '@/lib/reportes/productos';
import type { Cliente } from '@/lib/supabase/cliente';
import { unValor } from '@/lib/usuarios/presentacion';

export const metadata: Metadata = { title: 'Productos' };

const RUTA = '/admin/reportes/productos';
type Periodos = ReturnType<typeof periodosDelReporte>;
type Totales = ReturnType<typeof totalesDeProductos>;

const leer = (c: Cliente, p: Periodos['actual']) =>
  Promise.all([
    ventasPorProducto(c, p),
    gananciaPorProducto(c, p),
    ventasPorCategoria(c, p),
    productosSinVentas(c, p),
  ]);

function Cifras({ totales }: { totales: Totales }) {
  return (
    <>
      <Cifra
        grande
        ancho="mitad"
        etiqueta="Ventas"
        valor={formatearPesos(totales.ventasCentavos)}
        icono={Wallet}
        tono="bien"
      />
      <Cifra
        etiqueta="Costo"
        valor={formatearPesos(totales.costoCentavos)}
        icono={Package}
        tono="naranja"
      />
      <Cifra
        etiqueta="Ganancia"
        valor={formatearPesos(totales.gananciaCentavos)}
        nota="Ventas menos lo que costó hacerlas"
        icono={Coins}
        tono="azul"
      />
    </>
  );
}

export default async function ReporteDeProductos({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  const parametros = await searchParams;
  const hoy = diaEnArgentina(new Date());
  const periodos = periodosDelReporte(parametros, hoy);
  const categorias = unValor(parametros.vista) === 'categorias';
  const extra = categorias ? { vista: 'categorias' } : undefined;
  const { datos } = await exigirPaginaYLeer('admin', (c) => leer(c, periodos.actual));
  const [renglones, ganancia, deCategorias, sinVentas] = datos;
  const productos = productosConGanancia(renglones, ganancia);
  const totales = totalesDeProductos(productos);
  return (
    <EscenaDeReporte titulo="Productos" icono={BarChart3} ruta={RUTA} periodos={periodos} hoy={hoy}>
      {productos.length === 0 ? (
        <SinDatos>No hay ventas en este período.</SinDatos>
      ) : (
        <div className="space-y-4">
          {totales.sinCosto > 0 ? (
            <Aviso tono="naranja" icono={CircleAlert}>
              {totales.sinCosto === 1
                ? '1 producto vendido sin costo: se vendió'
                : `${totales.sinCosto} productos vendidos sin costo: se vendieron`}{' '}
              cuando no tenía receta o un insumo no tenía precio. No cuentan en el costo ni en la
              ganancia.
            </Aviso>
          ) : null}
          <Grilla>
            <Cifras totales={totales} />
            <VistaDeProductos
              ruta={RUTA}
              periodos={periodos}
              productos={productos}
              categorias={
                categorias ? categoriasConGanancia(renglones, ganancia, deCategorias) : null
              }
            />
            <SinVentas filas={sinVentas} ruta={RUTA} periodos={periodos} extra={extra} />
          </Grilla>
        </div>
      )}
    </EscenaDeReporte>
  );
}
