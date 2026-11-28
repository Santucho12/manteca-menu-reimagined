import { BarChart3, PackageX, Table2 } from 'lucide-react';
import Link from 'next/link';
import { Fila } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { textoDelPorcentaje } from '@/lib/costos/calculo';
import { formatearPesos } from '@/lib/plata';
import { filasDelBloque } from '@/lib/reportes/bloques';
import { COLOR_DE_REPORTE } from '@/lib/reportes/coloresDeGraficos';
import { paginaDe } from '@/lib/reportes/paginas';
import type { SinVentasLeido } from '@/lib/reportes/consultas';
import { enlaceDeReporte, type PeriodosDelReporte } from '@/lib/reportes/periodos';
import type { CategoriaConGanancia, ProductoConGanancia } from '@/lib/reportes/productos';
import { cantidadParaMostrar } from '@/lib/ventas/renglones';
import { cn } from '@/lib/utils';
import { GraficoDeBarras } from './Graficos';
import { BloqueDeReporte, PaginasDeReporte, VerTodos } from './Partes';

type ConGanancia = Pick<
  ProductoConGanancia,
  'ventasCentavos' | 'costoCentavos' | 'gananciaCentavos' | 'porcentaje'
>;
const pesos = (c: number) => <span className="tabular-nums">{formatearPesos(c)}</span>;

const Deja = ({ fila }: { fila: ConGanancia }) =>
  fila.porcentaje === null ? (
    <Chip tono="apagado">Sin costo</Chip>
  ) : (
    <Chip tono="bien">{textoDelPorcentaje(fila.porcentaje)}</Chip>
  );

const columnasDeGanancia = <T extends ConGanancia>(): Columna<T>[] => [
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
  { titulo: 'Deja', celda: (f) => <Deja fila={f} /> },
];

/** El producto y, debajo, cuánto se vendió de cada forma. */
function Nombre({ producto }: { producto: ProductoConGanancia }) {
  const formas = producto.presentaciones
    .map(
      (p) =>
        `${cantidadParaMostrar(p.cantidad)} × ${p.nombre || 'Sin presentación'} · ${formatearPesos(p.montoCentavos)}`,
    )
    .join(' · ');
  return (
    <span className="min-w-0 leading-tight">
      <span className="block font-semibold text-slate-900">{producto.nombre}</span>
      <span className="block text-[11px] font-normal text-slate-400">{formas}</span>
    </span>
  );
}

const tarjeta = (titulo: string, f: ConGanancia) => (
  <Fila
    ficha={null}
    titulo={titulo}
    detalle={`ventas ${formatearPesos(f.ventasCentavos)} · ganancia ${formatearPesos(f.gananciaCentavos)}`}
  />
);

export function TablaDeProductos({ filas }: { filas: ProductoConGanancia[] }) {
  const columnas: Columna<ProductoConGanancia>[] = [
    { titulo: 'Producto', ancho: 'minmax(0,2.2fr)', celda: (p) => <Nombre producto={p} /> },
    ...columnasDeGanancia<ProductoConGanancia>(),
  ];
  return (
    <Tabla
      etiqueta="Por producto"
      filas={filas}
      clave={(p) => p.clave}
      columnas={columnas}
      tarjeta={(p) => tarjeta(p.nombre, p)}
    />
  );
}

export function TablaDeCategorias({ filas }: { filas: CategoriaConGanancia[] }) {
  const columnas: Columna<CategoriaConGanancia>[] = [
    { titulo: 'Categoría', ancho: 'minmax(0,1.6fr)', celda: (c) => c.nombre },
    {
      titulo: 'Ventas que la incluyen',
      celda: (c) => <span className="tabular-nums">{c.ventas}</span>,
    },
    ...columnasDeGanancia<CategoriaConGanancia>(),
  ];
  return (
    <Tabla
      etiqueta="Por categoría"
      filas={filas}
      clave={(c) => c.clave}
      columnas={columnas}
      tarjeta={(c) => tarjeta(c.nombre, c)}
    />
  );
}

const PILDORA = 'rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors';

/** Por producto o por categoría: dos píldoras que cambian la tabla sin perder el período. */
export function SelectorDeVista({
  ruta,
  periodos,
  categorias,
}: {
  ruta: string;
  periodos: PeriodosDelReporte;
  categorias: boolean;
}) {
  const opcion = (texto: string, activa: boolean, extra?: Record<string, string>) => (
    <Link
      href={enlaceDeReporte(ruta, { actual: periodos.actual, extra })}
      aria-current={activa ? 'page' : undefined}
      className={cn(
        PILDORA,
        activa ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100',
      )}
    >
      {texto}
    </Link>
  );
  return (
    <nav aria-label="Ver la tabla" className="flex shrink-0 gap-1 rounded-full bg-slate-100/70 p-1">
      {opcion('Por producto', !categorias)}
      {opcion('Por categoría', categorias, { vista: 'categorias' })}
    </nav>
  );
}

type PropsDeLaVista = {
  ruta: string;
  periodos: PeriodosDelReporte;
  productos: ProductoConGanancia[];
  /** Con la vista por categoría, las categorías; si no, null. */
  categorias: CategoriaConGanancia[] | null;
};

/** El gráfico de los diez primeros y la tabla principal, por producto o por categoría. */
export function VistaDeProductos({ ruta, periodos, productos, categorias }: PropsDeLaVista) {
  const filas = categorias ?? productos;
  const pagina = paginaDe<ConGanancia & { clave: string; nombre: string }>(filas, periodos.pagina);
  const extra = categorias ? { vista: 'categorias' } : undefined;
  return (
    <>
      <BloqueDeReporte
        titulo={categorias ? 'Las diez categorías que más vendieron' : 'Los diez que más vendieron'}
        icono={BarChart3}
        tono="bien"
      >
        <GraficoDeBarras
          datos={filas.map((f) => ({ nombre: f.nombre, montoCentavos: f.ventasCentavos }))}
          color={COLOR_DE_REPORTE.productos}
        />
      </BloqueDeReporte>
      <BloqueDeReporte
        titulo={categorias ? 'Por categoría' : 'Por producto'}
        nota="Ventas es lo cobrado; el costo y la ganancia, de lo que tiene receta con precio."
        icono={Table2}
        tono="apagado"
        accion={
          <SelectorDeVista ruta={ruta} periodos={periodos} categorias={Boolean(categorias)} />
        }
      >
        {categorias ? (
          <TablaDeCategorias filas={paginaDe(categorias, periodos.pagina).filas} />
        ) : (
          <TablaDeProductos filas={paginaDe(productos, periodos.pagina).filas} />
        )}
        <PaginasDeReporte
          ruta={ruta}
          periodos={periodos}
          pagina={pagina.pagina}
          paginas={pagina.paginas}
          extra={extra}
        />
      </BloqueDeReporte>
    </>
  );
}

const SURTIDAS = 'Su categoría vendió surtidas';
const Surtidas = ({ p }: { p: SinVentasLeido }) =>
  p.categoria_con_surtidas ? <Chip tono="apagado">{SURTIDAS}</Chip> : '—';

const COLUMNAS_SIN_VENTAS: Columna<SinVentasLeido>[] = [
  { titulo: 'Producto', ancho: 'minmax(0,1.6fr)', celda: (p) => p.producto },
  { titulo: 'Categoría', celda: (p) => p.categoria },
  { titulo: 'Surtidas', celda: (p) => <Surtidas p={p} /> },
];

/** Lo visible en la carta, con precio, que no se vendió en el período. */
type PropsDeSinVentas = {
  filas: SinVentasLeido[];
  ruta: string;
  periodos: PeriodosDelReporte;
  extra?: Record<string, string>;
};

export function SinVentas({ filas, ruta, periodos, extra }: PropsDeSinVentas) {
  const bloque = filasDelBloque(filas, periodos.abrir === 'sin-ventas');
  return (
    <BloqueDeReporte
      titulo="Lo que no se vendió"
      nota="Visible en la carta y con precio, sin ninguna venta en el período. Una surtida no dice qué productos se llevó: si su categoría vendió surtidas, se marca."
      icono={PackageX}
      tono="apagado"
    >
      {filas.length === 0 ? (
        <p className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-8 text-center text-sm text-slate-500 md:mx-7">
          Todo lo de la carta se vendió al menos una vez.
        </p>
      ) : (
        <Tabla
          etiqueta="Sin ventas"
          filas={bloque.filas}
          clave={(p) => p.producto_id}
          columnas={COLUMNAS_SIN_VENTAS}
          tarjeta={(p) => (
            <Fila
              ficha={null}
              titulo={p.producto}
              detalle={p.categoria}
              chips={p.categoria_con_surtidas ? <Chip tono="apagado">{SURTIDAS}</Chip> : null}
            />
          )}
        />
      )}
      <VerTodos
        ruta={ruta}
        periodos={periodos}
        bloque="sin-ventas"
        escondidas={bloque.escondidas}
        total={filas.length}
        extra={extra}
      />
    </BloqueDeReporte>
  );
}
