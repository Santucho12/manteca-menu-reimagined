import { Cookie } from 'lucide-react';
import { Ficha, Fila } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import type { CategoriaDelPanel, ProductoDelPanel } from '@/lib/menu/panel';
import { TEXTOS_DE_ETIQUETA } from '@/lib/menu/publico';
import { estadoDelProducto, preciosDeLaFila } from '@/lib/menu/tablero';
import { cn } from '@/lib/utils';
import { AccionesDelMenu } from './AccionesDelMenu';

const enlaceDe = (p: ProductoDelPanel) => `/admin/menu/productos/${p.id}`;

const Etiqueta = ({ producto }: { producto: ProductoDelPanel }) =>
  producto.etiqueta ? <Chip tono="naranja">{TEXTOS_DE_ETIQUETA[producto.etiqueta]}</Chip> : null;

/** Cada forma con su precio; el de la categoría va más suave que el propio. */
function Precios({ producto }: { producto: ProductoDelPanel }) {
  return (
    <span className="flex flex-wrap justify-center gap-1">
      {preciosDeLaFila(producto.precios).map((p) => (
        <span
          key={p.forma}
          className={cn(
            'whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] tabular-nums',
            p.propio ? 'bg-slate-100 font-semibold text-slate-800' : 'bg-slate-50 text-slate-500',
          )}
        >
          {p.forma} {p.monto}
        </span>
      ))}
    </span>
  );
}

const Estado = ({ producto }: { producto: ProductoDelPanel }) => {
  const { texto, tono } = estadoDelProducto(producto);
  return <Chip tono={tono}>{texto}</Chip>;
};

const Acciones = ({ producto }: { producto: ProductoDelPanel }) => (
  <AccionesDelMenu
    tipo="producto"
    id={producto.id}
    nombre={producto.nombre}
    visible={producto.visible}
    editar={enlaceDe(producto)}
  />
);

const COLUMNAS: Columna<ProductoDelPanel>[] = [
  { titulo: 'Producto', ancho: 'minmax(0,1.3fr)', celda: (p) => p.nombre },
  { titulo: 'Precios', ancho: 'minmax(0,2fr)', celda: (p) => <Precios producto={p} /> },
  { titulo: 'Etiqueta', ancho: 'minmax(0,0.9fr)', celda: (p) => <Etiqueta producto={p} /> },
  { titulo: 'Estado', ancho: 'minmax(0,0.9fr)', celda: (p) => <Estado producto={p} /> },
  { titulo: 'Acciones', ancho: 'minmax(0,1.4fr)', celda: (p) => <Acciones producto={p} /> },
];

function TarjetaDeProducto({ producto }: { producto: ProductoDelPanel }) {
  return (
    <Fila
      href={enlaceDe(producto)}
      apagada={!producto.visible}
      ficha={<Ficha icono={Cookie} tono={producto.visible ? 'naranja' : 'apagado'} />}
      titulo={producto.nombre}
      detalle={preciosDeLaFila(producto.precios)
        .map((p) => `${p.forma} ${p.monto}`)
        .join(' · ')}
      chips={
        <>
          <Estado producto={producto} />
          <Etiqueta producto={producto} />
        </>
      }
      acciones={<Acciones producto={producto} />}
    />
  );
}

/** Los productos de una categoría: columnas en la computadora, tarjetas en el celular. */
export function TablaDeProductos({ categoria }: { categoria: CategoriaDelPanel }) {
  return (
    <Tabla
      etiqueta={`Productos de ${categoria.nombre}`}
      filas={categoria.productos}
      clave={(p) => p.id}
      columnas={COLUMNAS}
      enlace={enlaceDe}
      apagada={(p) => !p.visible}
      tarjeta={(p) => <TarjetaDeProducto producto={p} />}
    />
  );
}
