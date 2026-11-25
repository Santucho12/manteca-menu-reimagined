import { CircleAlert, Coins, Package, Table2, Wallet } from 'lucide-react';
import type { Metadata } from 'next';
import { Cifra } from '@/components/bento/Cifra';
import { Fila } from '@/components/bento/Filas';
import { Grilla } from '@/components/bento/Grilla';
import { Aviso, Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { EscenaDeReporte, SinDatos } from '@/components/reportes/EscenaDeReporte';
import { BloqueDeReporte } from '@/components/reportes/Partes';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { textoDelPorcentaje } from '@/lib/costos/calculo';
import { diaEnArgentina } from '@/lib/fechas';
import { contenidoParaEditar } from '@/lib/materia-prima/esquemas';
import { formatearPesos } from '@/lib/plata';
import { gananciaPorProducto } from '@/lib/reportes/consultas';
import { filasDeGanancia, totalesDeGanancia, type FilaDeGanancia } from '@/lib/reportes/ganancia';
import { periodosDelReporte, type ParametrosDeReporte } from '@/lib/reportes/periodos';

export const metadata: Metadata = { title: 'Ganancia por producto' };

const RUTA = '/admin/reportes/ganancia';
const pesos = (c: number) => <span className="tabular-nums">{formatearPesos(c)}</span>;

const COLUMNAS: Columna<FilaDeGanancia>[] = [
  { titulo: 'Producto', ancho: 'minmax(0,1.6fr)', celda: (f) => f.producto },
  {
    titulo: 'Vendidos',
    celda: (f) => <span className="tabular-nums">{contenidoParaEditar(f.unidades)}</span>,
  },
  { titulo: 'Ventas', celda: (f) => pesos(f.ventasCentavos) },
  { titulo: 'Costo', celda: (f) => pesos(f.costoCentavos) },
  {
    titulo: 'Ganancia',
    celda: (f) => (
      <span className="font-semibold tabular-nums text-slate-900">
        {formatearPesos(f.gananciaCentavos)}
      </span>
    ),
  },
  {
    titulo: 'Deja',
    celda: (f) =>
      f.porcentaje === null ? (
        <Chip tono="naranja">Sin costo</Chip>
      ) : (
        <Chip tono="bien">{textoDelPorcentaje(f.porcentaje)}</Chip>
      ),
  },
];

function PorProducto({ filas }: { filas: FilaDeGanancia[] }) {
  return (
    <>
      <BloqueDeReporte
        titulo="Por producto"
        nota="El que más dejó, primero."
        icono={Table2}
        tono="apagado"
      >
        <Tabla
          etiqueta="Ganancia por producto"
          filas={filas}
          clave={(f) => f.clave}
          columnas={COLUMNAS}
          tarjeta={(f) => (
            <Fila
              ficha={null}
              titulo={f.producto}
              detalle={`${contenidoParaEditar(f.unidades)} vendidos · ventas ${formatearPesos(f.ventasCentavos)} · costo ${formatearPesos(f.costoCentavos)}`}
              derecha={
                <span className="font-display font-bold tabular-nums">
                  {formatearPesos(f.gananciaCentavos)}
                </span>
              }
            />
          )}
        />
      </BloqueDeReporte>
    </>
  );
}

export default async function ReporteDeGanancia({
  searchParams,
}: {
  searchParams: Promise<ParametrosDeReporte>;
}) {
  const hoy = diaEnArgentina(new Date());
  const periodos = periodosDelReporte(await searchParams, hoy);
  const { datos } = await exigirPaginaYLeer('admin', (c) =>
    gananciaPorProducto(c, periodos.actual),
  );
  const filas = filasDeGanancia(datos);
  const totales = totalesDeGanancia(filas);
  return (
    <EscenaDeReporte
      titulo="Ganancia por producto"
      icono={Coins}
      ruta={RUTA}
      periodos={periodos}
      hoy={hoy}
      conComparacion={false}
    >
      {filas.length === 0 ? (
        <SinDatos>No hay ventas en este período.</SinDatos>
      ) : (
        <div className="space-y-4">
          {totales.sinCosto > 0 ? (
            <Aviso tono="naranja" icono={CircleAlert}>
              {totales.sinCosto} {totales.sinCosto === 1 ? 'venta' : 'ventas'} sin costo: se
              vendieron cuando el producto no tenía receta o un insumo no tenía precio. No cuentan
              en el costo ni en la ganancia.
            </Aviso>
          ) : null}
          <Grilla>
            <Cifra
              grande
              ancho="mitad"
              etiqueta="Ganancia"
              valor={formatearPesos(totales.gananciaCentavos)}
              nota="Ventas menos lo que costó hacerlas"
              icono={Coins}
              tono="bien"
            />
            <Cifra
              etiqueta="Ventas"
              valor={formatearPesos(totales.ventasCentavos)}
              icono={Wallet}
              tono="violeta"
            />
            <Cifra
              etiqueta="Costo"
              valor={formatearPesos(totales.costoCentavos)}
              icono={Package}
              tono="naranja"
            />
            <PorProducto filas={filas} />
          </Grilla>
        </div>
      )}
    </EscenaDeReporte>
  );
}
