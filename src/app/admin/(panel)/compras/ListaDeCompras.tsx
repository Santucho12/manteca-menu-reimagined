import { Ficha, Fila, Monto } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { diaDeLaSemana } from '@/lib/caja/diaDeLaSemana';
import type { CompraDeLaLista } from '@/lib/compras/consultas';
import { enlaceDeLaCompra } from '@/lib/compras/destino';
import { estadoEnLaLista } from '@/lib/compras/pantalla';
import { fechaCorta } from '@/lib/gastos/filas';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { formatearPesos } from '@/lib/plata';
import { InicialDelProveedor } from './InicialDelProveedor';

const articulos = (n: number) => (n === 1 ? '1 artículo' : `${n} artículos`);

const Pago = ({ compra, hoy }: { compra: CompraDeLaLista; hoy: string }) => {
  const { texto, tono } = estadoEnLaLista(compra, hoy);
  return <Chip tono={tono}>{texto}</Chip>;
};

const columnas = (hoy: string): Columna<CompraDeLaLista>[] => [
  {
    titulo: 'Fecha',
    ancho: 'minmax(0,0.8fr)',
    celda: (c) => (
      <span className="leading-tight">
        <span className="block tabular-nums">{fechaParaMostrar(c.fecha ?? '')}</span>
        <span className="block text-xs font-normal capitalize text-slate-400">
          {diaDeLaSemana(c.fecha ?? '')}
        </span>
      </span>
    ),
  },
  {
    titulo: 'Proveedor',
    ancho: 'minmax(0,1.4fr)',
    celda: (c) => (
      <span className="flex w-56 max-w-full min-w-0 items-center gap-2.5">
        <InicialDelProveedor nombre={c.proveedor} apagada={c.anulado} />
        <span className="truncate font-semibold text-slate-900">{c.proveedor}</span>
      </span>
    ),
  },
  { titulo: 'Qué', celda: (c) => articulos(c.renglones) },
  { titulo: 'Pago', celda: (c) => <Pago compra={c} hoy={hoy} /> },
  {
    titulo: 'Total',
    celda: (c) => (
      <span
        className={
          c.anulado
            ? 'tabular-nums text-slate-400 line-through'
            : 'font-semibold tabular-nums text-slate-900'
        }
      >
        {formatearPesos(c.total_centavos)}
      </span>
    ),
  },
];

function TarjetaDeCompra({ compra, hoy }: { compra: CompraDeLaLista; hoy: string }) {
  const { dia, mes } = fechaCorta(compra.fecha ?? '');
  return (
    <Fila
      href={enlaceDeLaCompra(compra.id)}
      apagada={compra.anulado}
      ficha={<Ficha arriba={dia} abajo={mes} tono={compra.anulado ? 'apagado' : 'turquesa'} />}
      titulo={compra.proveedor}
      detalle={`${articulos(compra.renglones)} · ${estadoEnLaLista(compra, hoy).texto}`}
      derecha={<Monto valor={formatearPesos(compra.total_centavos)} tachado={compra.anulado} />}
    />
  );
}

type Props = { compras: CompraDeLaLista[]; hoy: string; vacio: string };

/** Las compras del mes (pedido 199): columnas en la computadora y filas en el celular. */
export function ListaDeCompras({ compras, hoy, vacio }: Props) {
  if (compras.length === 0) {
    return (
      <p className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-10 text-center text-sm text-slate-500 md:mx-7">
        {vacio}
      </p>
    );
  }
  return (
    <Tabla
      etiqueta="Compras"
      filas={compras}
      clave={(c) => c.id}
      columnas={columnas(hoy)}
      enlace={(c) => enlaceDeLaCompra(c.id)}
      apagada={(c) => c.anulado}
      tarjeta={(c) => <TarjetaDeCompra compra={c} hoy={hoy} />}
    />
  );
}
