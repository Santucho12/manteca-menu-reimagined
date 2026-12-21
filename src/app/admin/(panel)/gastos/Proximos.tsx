import { Repeat } from 'lucide-react';
import { Anular } from '@/components/bento/Anular';
import { Desplegable } from '@/components/bento/Desplegable';
import { Ficha, Fila, Monto } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { diaDeLaSemana } from '@/lib/caja/diaDeLaSemana';
import { enlaceDelPorPagar } from '@/lib/gastos/editarPorPagar';
import { cuandoVence } from '@/lib/gastos/fijos';
import { fechaCorta } from '@/lib/gastos/filas';
import { noSePaga, tituloDeNoSePaga } from '@/lib/gastos/montoDeCompra';
import { fechaParaMostrar, nombreDeFrecuencia } from '@/lib/gastos/pantalla';
import { esElPagoPedido, type ItemPorPagar } from '@/lib/gastos/porPagar';
import { tonoDeVencimiento, vistaDelPago, type VistasDePorPagar } from '@/lib/gastos/tablero';
import { VISIBLES_EN_LAS_TABLAS } from '@/lib/panel/desplegable';
import { tonoDeFrecuencia } from '@/lib/panel/tonosDeLaRegla';
import { formatearPesos } from '@/lib/plata';
import { anularPorPagarDesdeElPanel } from './acciones';
import { anularCompraDesdeElPanel } from '../compras/acciones';
import { NoSePagaTodavia } from './NoSePagaTodavia';
import { BotonDePago } from './Pago';
import { SelectorDePorPagar } from './SelectorDePorPagar';
import { VolverAPorPagar } from './VolverAPorPagar';

type Props = {
  items: ItemPorPagar[];
  hoy: string;
  pagar?: string | undefined;
  etiqueta: string;
  vacio: string;
};

/**
 * Marcar como pago y "No se paga", que en un fijo sin vencer va en gris y bloqueado. En algo de
 * una compra, anula la compra entera, con lo que vino: es lo que acepta la base. `abierta` solo en
 * una de las vistas.
 */
function Acciones({ item, hoy, abierta }: { item: ItemPorPagar; hoy: string; abierta: boolean }) {
  // Un fijo pausado no tiene nada que pagar: se reactiva desde su ficha.
  if (item.pausado) return <span className="block text-center text-slate-400">—</span>;
  // Lo quitado no se paga: se puede volver a por pagar (pedido 172).
  if (item.quitado) return <VolverAPorPagar id={item.porPagarId!} />;
  const quitar = noSePaga(item, hoy);
  return (
    // Por encima del enlace de la fila, para poder tocar los botones.
    <span className="relative z-10 flex items-center justify-center gap-1">
      <BotonDePago item={item} hoy={hoy} abierta={abierta} />
      {quitar ? (
        <Anular
          chico
          id={quitar.id}
          anular={quitar.deCompra ? anularCompraDesdeElPanel : anularPorPagarDesdeElPanel}
          titulo={tituloDeNoSePaga(item, quitar.deCompra)}
          texto="No se paga"
          confirmar="Confirmar"
          aviso={quitar.deCompra ? 'Compra anulada' : 'Quitado de por pagar'}
        />
      ) : (
        <NoSePagaTodavia item={item} />
      )}
    </span>
  );
}

const Repeticion = ({ item }: { item: ItemPorPagar }) =>
  item.frecuencia ? (
    <Chip tono={tonoDeFrecuencia(item.frecuencia)} icono={Repeat}>
      {nombreDeFrecuencia(item.frecuencia)}
    </Chip>
  ) : (
    <span className="text-slate-500">Única vez</span>
  );

const columnas = (hoy: string, pagar?: string): Columna<ItemPorPagar>[] => [
  {
    titulo: 'Vence',
    ancho: 'minmax(0,0.8fr)',
    celda: (i) =>
      i.pausado ? (
        <span className="text-slate-400">—</span>
      ) : (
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
    celda: (i) =>
      i.pausado || i.quitado ? (
        <Chip>{i.pausado ? 'Pausado' : 'No se paga'}</Chip>
      ) : (
        <Chip tono={tonoDeVencimiento(i.fecha, hoy)}>{cuandoVence(i.fecha, hoy)}</Chip>
      ),
  },
  {
    titulo: 'Qué',
    ancho: 'minmax(0,1.4fr)',
    celda: (i) => (
      <span className="leading-tight">
        <span className="block font-semibold text-slate-900">{i.nombre}</span>
        {/* De una compra: la factura y algunos artículos (pedido 205). */}
        {i.productos ? (
          <span className="block text-xs font-normal text-slate-400">{i.productos}</span>
        ) : null}
        {i.parcial ? (
          <span className="block text-xs font-semibold text-amber-700">{i.parcial}</span>
        ) : null}
      </span>
    ),
  },
  { titulo: 'Frecuencia', ancho: 'minmax(0,1.1fr)', celda: (i) => <Repeticion item={i} /> },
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
  if (item.pausado) {
    return (
      <Fila
        href={enlaceDelPorPagar(item)}
        ficha={<Ficha arriba="—" tono="apagado" />}
        titulo={item.nombre}
        detalle={`Pausado · ${item.detalle}`}
        derecha={<Monto valor={formatearPesos(item.montoCentavos)} />}
      />
    );
  }
  const { dia, mes } = fechaCorta(item.fecha);
  return (
    <Fila
      href={enlaceDelPorPagar(item)}
      ficha={
        <Ficha
          arriba={dia}
          abajo={mes}
          tono={item.quitado ? 'apagado' : tonoDeVencimiento(item.fecha, hoy)}
        />
      }
      titulo={item.nombre}
      // La frecuencia de un fijo va en su pastilla: junto a cuándo vence no entraba en un renglón
      // a 360 px (pedido 211).
      detalle={[
        item.quitado ? 'No se paga' : cuandoVence(item.fecha, hoy),
        item.frecuencia ? null : item.detalle,
      ]
        .filter(Boolean)
        .join(' · ')}
      chips={item.frecuencia ? <Repeticion item={item} /> : undefined}
      derecha={<Monto valor={formatearPesos(item.montoCentavos)} />}
      // En el celular, los botones van debajo del nombre: a la derecha no entran.
      accionesAbajo={<Acciones item={item} hoy={hoy} abierta={false} />}
    />
  );
}

/** Lo que viene: cuándo vence, qué es, cuánto y el botón para anotarlo como pagado. */
export function TablaDeProximos({ items, hoy, pagar, etiqueta, vacio }: Props) {
  if (items.length === 0) {
    return (
      <p className="mx-6 mb-4 rounded-[20px] bg-emerald-50 px-5 py-10 text-center text-sm font-medium text-emerald-700 md:mx-7">
        {vacio}
      </p>
    );
  }
  return (
    <Tabla
      etiqueta={etiqueta}
      filas={items}
      clave={(i) => i.clave}
      columnas={columnas(hoy, pagar)}
      enlace={enlaceDelPorPagar}
      tarjeta={(i) => <TarjetaPorPagar item={i} hoy={hoy} />}
    />
  );
}

type PropsDeProximos = { vistas: VistasDePorPagar; hoy: string; pagar?: string | undefined };

/** Una sola tabla con tres botones: Por vencer (de entrada), Gastos fijos y Otros gastos (pedido 171). */
export function ProximosPagos({ vistas, hoy, pagar }: PropsDeProximos) {
  const comun = { hoy, pagar };
  // Las primeras 8; si lo que pidió un enlace quedó entre lo escondido, abre la tabla (pedido 176).
  const tabla = (items: ItemPorPagar[], etiqueta: string, vacio: string) => (
    <Desplegable
      visibles={VISIBLES_EN_LAS_TABLAS}
      total={items.length}
      abiertoAlInicio={items.slice(VISIBLES_EN_LAS_TABLAS).some((i) => esElPagoPedido(i, pagar))}
      corto={
        <TablaDeProximos
          {...comun}
          items={items.slice(0, VISIBLES_EN_LAS_TABLAS)}
          etiqueta={etiqueta}
          vacio={vacio}
        />
      }
      completo={<TablaDeProximos {...comun} items={items} etiqueta={etiqueta} vacio={vacio} />}
    />
  );
  return (
    <SelectorDePorPagar
      inicial={vistaDelPago(vistas, pagar)}
      vistas={[
        {
          valor: 'por-vencer',
          texto: 'Por vencer',
          cantidad: vistas.porVencer.length,
          contenido: tabla(
            vistas.porVencer,
            'Próximos pagos',
            'No hay nada por pagar en los próximos 30 días.',
          ),
        },
        {
          valor: 'fijos',
          texto: 'Gastos fijos',
          cantidad: vistas.fijos.length,
          contenido: tabla(vistas.fijos, 'Gastos fijos', 'Todavía no cargaste gastos fijos.'),
        },
        {
          valor: 'otros',
          texto: 'Otros gastos',
          cantidad: vistas.otros.length,
          contenido: tabla(vistas.otros, 'Otros gastos', 'No hay nada más por pagar.'),
        },
      ]}
    />
  );
}
