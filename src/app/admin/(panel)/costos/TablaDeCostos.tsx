import { Calculator, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Ficha, Fila } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { textoDelPorcentaje } from '@/lib/costos/calculo';
import { titulosDeCostos, type TituloDeCostos } from '@/lib/costos/conMargenes';
import { porCategoria } from '@/lib/costos/lista';
import { detalleDelProducto } from '@/lib/costos/resumenDeReceta';
import type { PresentacionConCosto, ProductoConCosto } from '@/lib/costos/consultas';
import { formatearPesos } from '@/lib/plata';

const pesos = (centavos: number | null) =>
  centavos === null ? <span className="text-slate-300">—</span> : formatearPesos(centavos);
const enlaceDe = (p: ProductoConCosto) => `/admin/costos/productos/${p.productoId}`;

/**
 * Lo que deja: rojo debajo del mínimo, verde si llega; sin costo, por qué falta. Lo de debajo del
 * mínimo lleva también su ícono y su nombre para el lector: no lo dice solo el color (pedido 214).
 */
export function Deja({ fila }: { fila: PresentacionConCosto }) {
  // El motivo es largo: baja de renglón en vez de salirse de la tarjeta del celular (pedido 238).
  if (fila.porcentaje === null) {
    return (
      <Chip tono="naranja" className="whitespace-normal rounded-xl">
        {fila.motivo ?? 'Sin costo'}
      </Chip>
    );
  }
  if (!fila.debajo) return <Chip tono="bien">{textoDelPorcentaje(fila.porcentaje)}</Chip>;
  return (
    <Chip tono="mal" icono={TriangleAlert}>
      {textoDelPorcentaje(fila.porcentaje)}
      <span className="sr-only"> · Debajo del mínimo</span>
    </Chip>
  );
}

/**
 * Una línea por forma de venta dentro de la fila del producto: la receta es una sola, pero cada
 * forma tiene su precio y deja distinto (pedido 131).
 */
function PorForma({
  producto,
  celda,
}: {
  producto: ProductoConCosto;
  celda: (p: PresentacionConCosto) => ReactNode;
}) {
  return (
    <div className="flex w-full flex-col divide-y divide-slate-100 tabular-nums">
      {producto.presentaciones.map((p) => (
        <div key={p.presentacionId} className="flex min-h-10 items-center justify-center py-1">
          {celda(p)}
        </div>
      ))}
    </div>
  );
}

function porForma(celda: (p: PresentacionConCosto) => ReactNode) {
  return function CeldaPorForma(producto: ProductoConCosto) {
    return <PorForma producto={producto} celda={celda} />;
  };
}

// Con varias formas, el nombre dice cuántas: así se ve que las líneas son del mismo producto.
function NombreDelProducto({ producto }: { producto: ProductoConCosto }) {
  const formas = producto.presentaciones.length;
  return (
    <span className="flex flex-col items-center gap-1">
      <span>{producto.producto}</span>
      {formas > 1 ? (
        <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
          {formas} formas de venta
        </span>
      ) : null}
    </span>
  );
}

type Celda = Omit<Columna<ProductoConCosto>, 'titulo'>;

const CELDAS: Record<TituloDeCostos, Celda> = {
  Producto: { ancho: 'minmax(0,1.4fr)', celda: (p) => <NombreDelProducto producto={p} /> },
  Presentación: { celda: porForma((p) => p.nombre) },
  Costo: { celda: porForma((p) => pesos(p.costo)) },
  Precio: { celda: porForma((p) => pesos(p.precio)) },
  Ganancia: {
    celda: porForma((p) => (
      <span className="font-semibold text-slate-900">{pesos(p.ganancia)}</span>
    )),
  },
  Recargo: { ancho: 'minmax(0,1.2fr)', celda: porForma((p) => <Deja fila={p} />) },
  Sugerido: {
    celda: porForma((p) => <span className="text-slate-500">{pesos(p.sugerido)}</span>),
  },
};

// Sin la columna del recargo, por qué falta el costo se dice en su lugar.
const COSTO_O_MOTIVO: Celda = {
  ancho: 'minmax(0,1.2fr)',
  celda: porForma((p) => (p.costo === null ? <Deja fila={p} /> : pesos(p.costo))),
};

const columnasDe = (conMargenes: boolean): Columna<ProductoConCosto>[] =>
  titulosDeCostos(conMargenes).map((titulo) => ({
    titulo,
    ...(titulo === 'Costo' && !conMargenes ? COSTO_O_MOTIVO : CELDAS[titulo]),
  }));

// En el celular, cada etiqueta lleva el nombre de su forma: si no, «Falta la receta» se repetía
// sin decir de cuál.
const DejaDeLaForma = ({ fila }: { fila: PresentacionConCosto }) => (
  <span className="inline-flex flex-wrap items-center gap-1 text-[11px] font-semibold text-slate-500">
    {fila.nombre}
    <Deja fila={fila} />
  </span>
);

type ConMargenes = { conMargenes: boolean };

// Sin recargos quedan las etiquetas de lo que no tiene costo: el resto ya lo dice la línea gris.
function TarjetaDeCosto({ producto, conMargenes }: { producto: ProductoConCosto } & ConMargenes) {
  const debajo = conMargenes && producto.presentaciones.some((p) => p.debajo);
  const conEtiqueta = producto.presentaciones.filter((p) => conMargenes || p.costo === null);
  return (
    <Fila
      href={enlaceDe(producto)}
      ficha={<Ficha icono={Calculator} tono={debajo ? 'mal' : 'violeta'} />}
      titulo={producto.producto}
      detalle={detalleDelProducto(producto.presentaciones)}
      chips={conEtiqueta.map((p) => (
        <DejaDeLaForma key={p.presentacionId} fila={p} />
      ))}
    />
  );
}

function TablaDeUnaCategoria({
  categoria,
  filas,
  conMargenes,
}: { categoria: string; filas: ProductoConCosto[] } & ConMargenes) {
  return (
    <section aria-label={categoria} className="mt-2">
      <h3 className="mx-6 mb-1 flex items-center gap-2 border-b border-slate-100 pb-2 font-display text-base font-bold text-slate-900 md:mx-7">
        {categoria}
        <span className="text-[12px] font-semibold text-slate-400">{filas.length}</span>
      </h3>
      <Tabla
        etiqueta={`Costos de ${categoria}`}
        filas={filas}
        clave={(p) => p.productoId}
        columnas={columnasDe(conMargenes)}
        enlace={enlaceDe}
        tarjeta={(p) => <TarjetaDeCosto producto={p} conMargenes={conMargenes} />}
      />
    </section>
  );
}

/** Los productos por categoría, como en el menú; cada uno con sus formas de venta adentro. */
export function TablaDeCostos({ filas, conMargenes }: { filas: ProductoConCosto[] } & ConMargenes) {
  return (
    <div className="space-y-6 pb-2">
      {porCategoria(filas).map((g) => (
        <TablaDeUnaCategoria
          key={g.categoria}
          categoria={g.categoria}
          filas={g.productos}
          conMargenes={conMargenes}
        />
      ))}
    </div>
  );
}
