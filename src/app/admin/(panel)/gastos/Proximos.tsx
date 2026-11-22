import { Repeat } from 'lucide-react';
import Link from 'next/link';
import { Anular } from '@/components/bento/Anular';
import { Ficha, Fila, Monto } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { diaDeLaSemana } from '@/lib/caja/diaDeLaSemana';
import { cuandoVence } from '@/lib/gastos/fijos';
import { fechaCorta } from '@/lib/gastos/filas';
import { fechaParaMostrar, nombreDeFrecuencia, nombreDeMedio } from '@/lib/gastos/pantalla';
import { esElPagoPedido, type ItemPorPagar } from '@/lib/gastos/porPagar';
import { tonoDeVencimiento } from '@/lib/gastos/tablero';
import { tonoDeFrecuencia } from '@/lib/panel/tonosDeLaRegla';
import { formatearPesos } from '@/lib/plata';
import { anularPorPagarDesdeElPanel } from './acciones';
import { BotonDePago } from './Pago';

type Props = { items: ItemPorPagar[]; hoy: string; pagar?: string | undefined };

/** Marcar como pago y, lo anotado suelto, "No se paga". `abierta` solo en una de las dos vistas. */
function Acciones({ item, hoy, abierta }: { item: ItemPorPagar; hoy: string; abierta: boolean }) {
  return (
    <span className="flex items-center justify-center gap-1">
      <BotonDePago item={item} hoy={hoy} abierta={abierta} />
      {item.porPagarId ? (
        <Anular
          chico
          id={item.porPagarId}
          anular={anularPorPagarDesdeElPanel}
          titulo={`No se paga: ${item.nombre}`}
          texto="No se paga"
          confirmar="Confirmar"
          aviso="Quitado de por pagar"
        />
      ) : null}
    </span>
  );
}

/** Lo de un fijo lleva a su ficha; lo anotado suelto no tiene otra pantalla. */
function Nombre({ item }: { item: ItemPorPagar }) {
  if (!item.fijoId) return <span className="font-semibold text-slate-900">{item.nombre}</span>;
  return (
    <Link
      href={`/admin/gastos/fijos/${item.fijoId}`}
      className="font-semibold text-slate-900 underline-offset-4 hover:underline"
    >
      {item.nombre}
    </Link>
  );
}

const Origen = ({ item }: { item: ItemPorPagar }) =>
  item.frecuencia ? (
    <Chip tono={tonoDeFrecuencia(item.frecuencia)} icono={Repeat}>
      {nombreDeFrecuencia(item.frecuencia)}
    </Chip>
  ) : (
    <span className="text-slate-500">Suelto</span>
  );

const columnas = (hoy: string, pagar?: string): Columna<ItemPorPagar>[] => [
  {
    titulo: 'Vence',
    ancho: 'minmax(0,0.8fr)',
    celda: (i) => (
      <span className="leading-tight">
        <span className="block tabular-nums">{fechaParaMostrar(i.fecha)}</span>
        <span className="block text-xs font-normal capitalize text-slate-400">
          {diaDeLaSemana(i.fecha)}
        </span>
      </span>
    ),
  },
  {
    titulo: 'Cuándo',
    ancho: 'minmax(0,0.9fr)',
    celda: (i) => <Chip tono={tonoDeVencimiento(i.fecha, hoy)}>{cuandoVence(i.fecha, hoy)}</Chip>,
  },
  { titulo: 'Qué', ancho: 'minmax(0,1.4fr)', celda: (i) => <Nombre item={i} /> },
  { titulo: 'Origen', ancho: 'minmax(0,1.1fr)', celda: (i) => <Origen item={i} /> },
  {
    titulo: 'Medio',
    celda: (i) =>
      i.medio ? nombreDeMedio(i.medio) : <span className="text-slate-400">Al pagarlo</span>,
  },
  {
    titulo: 'Monto',
    celda: (i) => (
      <span className="font-semibold tabular-nums text-slate-900">
        {formatearPesos(i.montoCentavos)}
      </span>
    ),
  },
  {
    titulo: 'Acción',
    ancho: 'minmax(0,1.5fr)',
    celda: (i) => <Acciones item={i} hoy={hoy} abierta={esElPagoPedido(i, pagar)} />,
  },
];

function TarjetaPorPagar({ item, hoy }: { item: ItemPorPagar; hoy: string }) {
  const { dia, mes } = fechaCorta(item.fecha);
  return (
    <Fila
      ficha={<Ficha arriba={dia} abajo={mes} tono={tonoDeVencimiento(item.fecha, hoy)} />}
      titulo={<Nombre item={item} />}
      detalle={`${cuandoVence(item.fecha, hoy)} · ${item.detalle}`}
      derecha={<Monto valor={formatearPesos(item.montoCentavos)} />}
      // En el celular, los botones van debajo del nombre: a la derecha no entran.
      chips={<Acciones item={item} hoy={hoy} abierta={false} />}
    />
  );
}

/** Lo que viene: cuándo vence, qué es, cuánto y el botón para anotarlo como pagado. */
export function TablaDeProximos({ items, hoy, pagar }: Props) {
  if (items.length === 0) {
    return (
      <p className="mx-6 mb-4 rounded-[20px] bg-emerald-50 px-5 py-10 text-center text-sm font-medium text-emerald-700 md:mx-7">
        No hay nada por pagar en los próximos 30 días.
      </p>
    );
  }
  return (
    <Tabla
      etiqueta="Próximos pagos"
      filas={items}
      clave={(i) => i.clave}
      columnas={columnas(hoy, pagar)}
      tarjeta={(i) => <TarjetaPorPagar item={i} hoy={hoy} />}
    />
  );
}
