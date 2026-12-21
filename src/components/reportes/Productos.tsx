import { BarChart3, Croissant, LayoutGrid, PackageX, Table2 } from 'lucide-react';
import Link from 'next/link';
import { Fila } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { FLOTA } from '@/components/bento/tonos';
import { textoDelPorcentaje } from '@/lib/costos/calculo';
import { formatearPesos } from '@/lib/plata';
import { filasDelBloque } from '@/lib/reportes/bloques';
import { COLOR_DE_REPORTE, COLORES_DE_LOS_DIEZ } from '@/lib/reportes/coloresDeGraficos';
import { paginaDe } from '@/lib/reportes/paginas';
import type { SinVentasLeido } from '@/lib/reportes/consultas';
import { enlaceDeReporte, type PeriodosDelReporte } from '@/lib/reportes/periodos';
import { extraDeLaVista, opcionesDeLaVista } from '@/lib/reportes/vista';
import { cn } from '@/lib/utils';
import {
  barraDelRecargo,
  formasDelProducto,
  recargoMasAlto,
  type CategoriaConGanancia,
  type ProductoConGanancia,
} from '@/lib/reportes/productos';
import { GraficoDeBarras } from './Graficos';
import { BloqueDeReporte, PaginasDeReporte, VerTodos } from './Partes';

type ConGanancia = Pick<
  ProductoConGanancia,
  'ventasCentavos' | 'costoCentavos' | 'gananciaCentavos' | 'porcentaje'
>;

// Lo que deja plata va en verde; lo que se vendió a menos de lo que cuesta, en rojo (pedido 243).
const colorDe = (pierde: boolean) => (pierde ? 'text-rose-600' : 'text-emerald-700');

/** El recargo: una barrita contra el más alto de la lista, con su porcentaje; sin costo, gris. */
function Deja({ fila, masAlto }: { fila: ConGanancia; masAlto: number }) {
  if (fila.porcentaje === null) return <Chip tono="apagado">Sin costo</Chip>;
  const pierde = fila.porcentaje < 0;
  return (
    <span className="flex w-full max-w-[150px] items-center gap-2">
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
        <span
          className="block h-full rounded-full bg-emerald-500"
          style={{ width: `${barraDelRecargo(fila.porcentaje, masAlto)}%` }}
        />
      </span>
      {/* Sin bajar de renglón: «1089,6 %» no entraba en el ancho de antes (pedido 238). */}
      <span
        className={cn(
          'min-w-12 whitespace-nowrap text-right text-[12px] font-bold tabular-nums',
          colorDe(pierde),
        )}
      >
        {textoDelPorcentaje(fila.porcentaje)}
      </span>
    </span>
  );
}

// Ventas en negro, el costo en gris y la ganancia en verde: se lee de un vistazo qué entra y qué queda.
const columnasDeGanancia = <T extends ConGanancia>(filas: T[]): Columna<T>[] => [
  {
    titulo: 'Ventas',
    celda: (f) => (
      <span className="font-semibold tabular-nums text-slate-900">
        {formatearPesos(f.ventasCentavos)}
      </span>
    ),
  },
  {
    titulo: 'Costo',
    celda: (f) => (
      <span className="tabular-nums text-slate-400">{formatearPesos(f.costoCentavos)}</span>
    ),
  },
  {
    titulo: 'Ganancia',
    celda: (f) => (
      <span className={cn('font-semibold tabular-nums', colorDe(f.gananciaCentavos < 0))}>
        {formatearPesos(f.gananciaCentavos)}
      </span>
    ),
  },
  {
    titulo: 'Recargo',
    ancho: 'minmax(0,1.2fr)',
    celda: (f) => <Deja fila={f} masAlto={recargoMasAlto(filas)} />,
  },
];

/** El producto y, debajo, una pastilla por forma vendida; el monto de cada una, al pasar el mouse. */
function Nombre({ producto }: { producto: ProductoConGanancia }) {
  return (
    <span className="flex min-w-0 flex-col items-center gap-1.5">
      <span className="font-semibold text-slate-900">{producto.nombre}</span>
      <span className="flex flex-wrap justify-center gap-1">
        {formasDelProducto(producto.presentaciones).map((f) => (
          <span
            key={f.texto}
            title={f.monto}
            className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
          >
            {f.texto}
          </span>
        ))}
      </span>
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
    ...columnasDeGanancia(filas),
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
    {
      titulo: 'Categoría',
      ancho: 'minmax(0,1.6fr)',
      celda: (c) => <span className="font-semibold text-slate-900">{c.nombre}</span>,
    },
    {
      titulo: 'Ventas que la incluyen',
      celda: (c) => <span className="tabular-nums">{c.ventas}</span>,
    },
    ...columnasDeGanancia(filas),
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

type PropsDelSelector = { ruta: string; periodos: PeriodosDelReporte; categorias: boolean };

/**
 * Por producto o por categoría, entre las cifras y el gráfico: las cifras no cambian con la vista;
 * el gráfico y la tabla de abajo, sí (Santiago, 2026-11-28, pedido 157).
 */
export function SelectorDeVista({ ruta, periodos, categorias }: PropsDelSelector) {
  return (
    <nav
      aria-label="Ver por producto o por categoría"
      className={cn('grid grid-cols-2 gap-1.5 rounded-[28px] bg-white p-1.5', FLOTA)}
    >
      {opcionesDeLaVista(categorias).map((o, i) => {
        const Icono = i === 0 ? LayoutGrid : Croissant;
        return (
          <Link
            key={o.texto}
            href={enlaceDeReporte(ruta, { actual: periodos.actual, extra: o.extra })}
            aria-current={o.activa ? 'page' : undefined}
            className={cn(
              'flex h-11 items-center justify-center gap-2 rounded-[22px] text-sm font-semibold transition-colors',
              o.activa
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900',
            )}
          >
            <Icono size={16} aria-hidden="true" />
            {o.texto}
          </Link>
        );
      })}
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

/** El gráfico de los diez que más vendieron y la tabla principal, de mayor a menor venta. */
export function VistaDeProductos({ ruta, periodos, productos, categorias }: PropsDeLaVista) {
  const filas = categorias ?? productos;
  const pagina = paginaDe<ConGanancia & { clave: string; nombre: string }>(filas, periodos.pagina);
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
          colores={COLORES_DE_LOS_DIEZ}
        />
      </BloqueDeReporte>
      <BloqueDeReporte
        titulo={categorias ? 'Por categoría' : 'Por producto'}
        nota="Ventas es lo cobrado; el costo y la ganancia, de lo que tiene receta con precio."
        icono={Table2}
        tono="apagado"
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
          extra={extraDeLaVista(Boolean(categorias))}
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
