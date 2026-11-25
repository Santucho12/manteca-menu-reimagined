import { Calculator } from 'lucide-react';
import { Ficha, Fila } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { textoDelPorcentaje } from '@/lib/costos/calculo';
import type { PresentacionConCosto, ProductoConCosto } from '@/lib/costos/consultas';
import { formatearPesos } from '@/lib/plata';

// Cada presentación es una fila: el producto se repite para no perder la referencia.
type FilaDeLaTabla = PresentacionConCosto & { producto: ProductoConCosto };

const pesos = (centavos: number | null) =>
  centavos === null ? <span className="text-slate-300">—</span> : formatearPesos(centavos);
const enlaceDe = (f: FilaDeLaTabla) => `/admin/costos/productos/${f.producto.productoId}`;

/** Lo que deja: rojo debajo del mínimo, verde si llega; sin costo, por qué falta. */
export function Deja({ fila }: { fila: PresentacionConCosto }) {
  if (fila.porcentaje === null) return <Chip tono="naranja">{fila.motivo ?? 'Sin costo'}</Chip>;
  return <Chip tono={fila.debajo ? 'mal' : 'bien'}>{textoDelPorcentaje(fila.porcentaje)}</Chip>;
}

const COLUMNAS: Columna<FilaDeLaTabla>[] = [
  { titulo: 'Producto', ancho: 'minmax(0,1.4fr)', celda: (f) => f.producto.producto },
  { titulo: 'Presentación', celda: (f) => f.nombre },
  { titulo: 'Costo', celda: (f) => <span className="tabular-nums">{pesos(f.costo)}</span> },
  { titulo: 'Precio', celda: (f) => <span className="tabular-nums">{pesos(f.precio)}</span> },
  {
    titulo: 'Ganancia',
    celda: (f) => (
      <span className="font-semibold tabular-nums text-slate-900">{pesos(f.ganancia)}</span>
    ),
  },
  { titulo: 'Deja', ancho: 'minmax(0,1.2fr)', celda: (f) => <Deja fila={f} /> },
  {
    titulo: 'Sugerido',
    celda: (f) => <span className="tabular-nums text-slate-500">{pesos(f.sugerido)}</span>,
  },
];

function TarjetaDeCosto({ fila }: { fila: FilaDeLaTabla }) {
  const detalle =
    fila.costo === null
      ? (fila.motivo ?? 'Sin costo')
      : `Cuesta ${formatearPesos(fila.costo)} · se vende a ${fila.precio === null ? '—' : formatearPesos(fila.precio)}`;
  return (
    <Fila
      href={enlaceDe(fila)}
      ficha={<Ficha icono={Calculator} tono={fila.debajo ? 'mal' : 'violeta'} />}
      titulo={`${fila.producto.producto} · ${fila.nombre}`}
      detalle={detalle}
      chips={<Deja fila={fila} />}
    />
  );
}

/** El costo y la ganancia de cada presentación, del que menos deja al que más. */
export function TablaDeCostos({ filas }: { filas: ProductoConCosto[] }) {
  const presentaciones = filas.flatMap((producto) =>
    producto.presentaciones.map((p) => ({ ...p, producto })),
  );
  return (
    <Tabla
      etiqueta="Costos de los productos"
      filas={presentaciones}
      clave={(f) => `${f.producto.productoId}-${f.presentacionId}`}
      columnas={COLUMNAS}
      enlace={enlaceDe}
      tarjeta={(f) => <TarjetaDeCosto fila={f} />}
    />
  );
}
