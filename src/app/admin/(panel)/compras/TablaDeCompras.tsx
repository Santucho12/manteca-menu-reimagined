import { ShoppingCart } from 'lucide-react';
import { Ficha, Fila, Monto } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import type { FilaDeCompra } from '@/lib/compras/consultas';
import { estadoDeCompra, pagoDeCompra } from '@/lib/compras/pantalla';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { formatearPesos } from '@/lib/plata';

export const TONOS_DE_COMPRA = { Pedida: 'violeta', Recibida: 'bien', Anulada: 'apagado' } as const;

const enlaceDe = (f: FilaDeCompra) => `/admin/compras/${f.id}`;
const cuando = (f: FilaDeCompra) => (f.fecha ? fechaParaMostrar(f.fecha) : 'Sin recibir');
const renglones = (f: FilaDeCompra) =>
  f.renglones === 1 ? '1 artículo' : `${f.renglones} artículos`;

const Estado = ({ fila }: { fila: FilaDeCompra }) => {
  const estado = estadoDeCompra(fila);
  return <Chip tono={TONOS_DE_COMPRA[estado]}>{estado}</Chip>;
};

// Pagada en verde; por pagar en naranja; un pedido todavía no tiene pago.
function Pago({ fila }: { fila: FilaDeCompra }) {
  if (fila.estado === 'pedida' || fila.anulado) return <span className="text-slate-300">—</span>;
  const texto = pagoDeCompra({ gasto: fila.pagada, vencimiento: fila.vencimiento });
  return <Chip tono={fila.pagada ? 'bien' : 'naranja'}>{texto}</Chip>;
}

const COLUMNAS: Columna<FilaDeCompra>[] = [
  { titulo: 'Proveedor', ancho: 'minmax(0,1.4fr)', celda: (f) => f.proveedor },
  { titulo: 'Llegó', celda: (f) => <span className="tabular-nums">{cuando(f)}</span> },
  { titulo: 'Artículos', ancho: 'minmax(0,0.8fr)', celda: renglones },
  { titulo: 'Pago', ancho: 'minmax(0,1.4fr)', celda: (f) => <Pago fila={f} /> },
  { titulo: 'Estado', ancho: 'minmax(0,0.9fr)', celda: (f) => <Estado fila={f} /> },
  {
    titulo: 'Total',
    celda: (f) => (
      <span
        className={
          f.anulado
            ? 'tabular-nums text-slate-400 line-through'
            : 'font-semibold tabular-nums text-slate-900'
        }
      >
        {formatearPesos(f.total_centavos)}
      </span>
    ),
  },
];

function TarjetaDeCompra({ fila }: { fila: FilaDeCompra }) {
  const estado = estadoDeCompra(fila);
  return (
    <Fila
      href={enlaceDe(fila)}
      apagada={fila.anulado}
      ficha={<Ficha icono={ShoppingCart} tono={TONOS_DE_COMPRA[estado]} />}
      titulo={fila.proveedor}
      detalle={`${cuando(fila)} · ${renglones(fila)}`}
      chips={
        <>
          <Estado fila={fila} />
          <Pago fila={fila} />
        </>
      }
      derecha={<Monto valor={formatearPesos(fila.total_centavos)} tachado={fila.anulado} />}
    />
  );
}

/** Las compras y los pedidos del período: columnas en la computadora, tarjetas en el celular. */
export function TablaDeCompras({ filas }: { filas: FilaDeCompra[] }) {
  if (filas.length === 0) {
    return (
      <p className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-10 text-center text-sm text-slate-500 md:mx-7">
        No hay compras en este período. Cambiá el período o el proveedor, o cargá una con Cargar
        compra.
      </p>
    );
  }
  return (
    <Tabla
      etiqueta="Compras"
      filas={filas}
      clave={(f) => f.id}
      columnas={COLUMNAS}
      enlace={enlaceDe}
      apagada={(f) => f.anulado}
      tarjeta={(f) => <TarjetaDeCompra fila={f} />}
    />
  );
}
