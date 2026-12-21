import { BarChart3, CircleAlert, Coins, Package, Wallet } from 'lucide-react';
import type { Metadata } from 'next';
import { Cifra } from '@/components/bento/Cifra';
import { Grilla } from '@/components/bento/Grilla';
import { Aviso } from '@/components/bento/Pildoras';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { SelectorDeVista, SinVentas, VistaDeProductos } from '@/components/reportes/Productos';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { formatearPesos } from '@/lib/plata';
import {
  gananciaPorProducto,
  productosSinVentas,
  ventasPorCategoria,
  ventasPorDia,
  ventasPorProducto,
} from '@/lib/reportes/consultas';
import { periodosDelReporte, type ParametrosDeReporte } from '@/lib/reportes/periodos';
import { enCategorias, extraDeLaVista } from '@/lib/reportes/vista';
import {
  avisoSinDetalle,
  categoriasConGanancia,
  ETIQUETAS_DE_PRODUCTOS,
  notaDeLaGanancia,
  productosConGanancia,
  totalesDeProductos,
  ventasSinDetalle,
} from '@/lib/reportes/productos';
import { totalesDeVentas } from '@/lib/reportes/ventas';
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
    ventasPorDia(c, p),
  ]);

/** Lo vendido sin costo y lo vendido sin el detalle de sus productos, cada uno con su aviso. */
function Avisos({ sinCosto, sinDetalle }: { sinCosto: number; sinDetalle: number | null }) {
  return (
    <>
      {sinCosto > 0 ? (
        <Aviso tono="naranja" icono={CircleAlert}>
          {sinCosto === 1
            ? '1 producto vendido sin costo: se vendió'
            : `${sinCosto} productos vendidos sin costo: se vendieron`}{' '}
          cuando no tenía receta o un insumo no tenía precio. No cuentan en el costo ni en la
          ganancia.
        </Aviso>
      ) : null}
      {sinDetalle ? (
        <Aviso tono="naranja" icono={CircleAlert}>
          {avisoSinDetalle(sinDetalle)}
        </Aviso>
      ) : null}
    </>
  );
}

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
        etiqueta={ETIQUETAS_DE_PRODUCTOS.costo}
        valor={formatearPesos(totales.costoCentavos)}
        icono={Package}
        tono="naranja"
      />
      <Cifra
        etiqueta={ETIQUETAS_DE_PRODUCTOS.ganancia}
        valor={formatearPesos(totales.gananciaCentavos)}
        nota={notaDeLaGanancia(totales)}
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
  const categorias = enCategorias(unValor(parametros.vista));
  const extra = extraDeLaVista(categorias);
  const { datos } = await exigirPaginaYLeer('admin', (c) => leer(c, periodos.actual));
  const [renglones, ganancia, deCategorias, sinVentas, dias] = datos;
  const productos = productosConGanancia(renglones, ganancia);
  const totales = totalesDeProductos(productos);
  const sinDetalle = ventasSinDetalle(totalesDeVentas(dias).montoCentavos, totales.ventasCentavos);
  return (
    <EscenaDeReporte
      titulo="Productos"
      icono={BarChart3}
      ruta={RUTA}
      periodos={periodos}
      hoy={hoy}
      conserva={extra}
    >
      {productos.length === 0 ? (
        <SinDatos>
          {sinDetalle ? avisoSinDetalle(sinDetalle) : 'No hay ventas en este período.'}
        </SinDatos>
      ) : (
        <div className="space-y-4">
          <Avisos sinCosto={totales.productosSinCosto} sinDetalle={sinDetalle} />
          <Grilla>
            <Cifras totales={totales} />
          </Grilla>
          <SelectorDeVista ruta={RUTA} periodos={periodos} categorias={categorias} />
          <Grilla>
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
