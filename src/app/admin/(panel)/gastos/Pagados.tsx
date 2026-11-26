import { Banknote, ChevronLeft, ChevronRight, PackageCheck, Repeat } from 'lucide-react';
import Link from 'next/link';
import { Ficha, Fila, Monto } from '@/components/bento/Filas';
import { Filtros, PildoraDeSeleccion } from '@/components/bento/Filtros';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { diaDeLaSemana } from '@/lib/caja/diaDeLaSemana';
import type { FilaDeGasto, OpcionDeCategoria } from '@/lib/gastos/consultas';
import { esDeCaja, marcaDeCaja } from '@/lib/gastos/deCaja';
import { detalleDelGasto, fechaCorta, marcaDeDetalle, nombreDelGasto } from '@/lib/gastos/filas';
import { esElMesDeHoy, mesAnterior, mesSiguiente, nombreDelMes } from '@/lib/gastos/meses';
import {
  enlaceDeGastos,
  fechaParaMostrar,
  nombreDeFrecuencia,
  nombreDeMedio,
  type FiltrosDeGastos,
} from '@/lib/gastos/pantalla';
import { tonoDeFrecuencia, tonoDelMedio } from '@/lib/panel/tonosDeLaRegla';
import { formatearPesos } from '@/lib/plata';

type PropsDelMes = { filtros: FiltrosDeGastos; hoy: string };

const FLECHA =
  'grid size-9 place-items-center rounded-full bg-white text-slate-600 ring-1 ring-slate-200 transition-all hover:text-slate-900 hover:shadow-md';

/** El mes de Pagados, con flechas: no se pasa del mes de hoy. */
export function MesConFlechas({ filtros, hoy }: PropsDelMes) {
  const ir = (mes: string) => enlaceDeGastos({ ...filtros, mes, pagina: 1 }, hoy);
  return (
    <div className="flex items-center gap-1.5">
      <Link href={ir(mesAnterior(filtros.mes))} aria-label="Mes anterior" className={FLECHA}>
        <ChevronLeft size={16} aria-hidden="true" />
      </Link>
      <span className="min-w-32 text-center text-sm font-semibold capitalize text-slate-900">
        {nombreDelMes(filtros.mes)}
      </span>
      {esElMesDeHoy(filtros.mes, hoy) ? (
        <span aria-hidden="true" className="size-9" />
      ) : (
        <Link href={ir(mesSiguiente(filtros.mes))} aria-label="Mes siguiente" className={FLECHA}>
          <ChevronRight size={16} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

const TIPOS = [
  { valor: '', texto: 'Todos los gastos' },
  { valor: 'fijos', texto: 'Solo los fijos' },
  { valor: 'caja', texto: 'Solo los de caja' },
  // Las compras se ven acá (pedido 118).
  { valor: 'mercaderia', texto: 'Solo la mercadería' },
];

/** El tipo y la categoría, en píldoras: cada cambio vuelve a pedir la lista. */
export function FiltrosDePagados({
  filtros,
  hoy,
  categorias,
}: PropsDelMes & { categorias: OpcionDeCategoria[] }) {
  const ocultos: Record<string, string> = esElMesDeHoy(filtros.mes, hoy)
    ? {}
    : { mes: filtros.mes };
  return (
    <Filtros accion="/admin/gastos" ocultos={ocultos}>
      <PildoraDeSeleccion
        name="tipo"
        etiqueta="Tipo de gasto"
        valor={filtros.tipo ?? ''}
        opciones={TIPOS}
      />
      <PildoraDeSeleccion
        name="categoria"
        etiqueta="Categoría"
        valor={filtros.categoriaId ?? ''}
        opciones={[
          { valor: '', texto: 'Todas las categorías' },
          ...categorias.map((c) => ({
            valor: c.id,
            texto: c.activo ? c.nombre : `${c.nombre} (desactivada)`,
          })),
        ]}
      />
    </Filtros>
  );
}

const NADA = <span className="text-slate-300">—</span>;

/** De dónde salió: un fijo (con cada cuánto), el cierre de caja, o cargado suelto. */
function Origen({ g }: { g: FilaDeGasto }) {
  if (g.frecuencia) {
    return (
      <Chip tono={tonoDeFrecuencia(g.frecuencia)} icono={Repeat}>
        {nombreDeFrecuencia(g.frecuencia)}
      </Chip>
    );
  }
  const deCaja = marcaDeCaja(g);
  if (deCaja) {
    return (
      <Chip tono="naranja" icono={Banknote}>
        {deCaja}
      </Chip>
    );
  }
  return <span className="text-slate-500">Suelto</span>;
}

// En la lista y en lo pagado del proveedor, que no lleva la columna Origen (pedido 118).
function ConDetalle({ g }: { g: FilaDeGasto }) {
  const marca = marcaDeDetalle(g);
  return marca ? (
    <Chip tono="violeta" icono={PackageCheck}>
      {marca}
    </Chip>
  ) : null;
}

const Fecha = ({ fecha }: { fecha: string }) => (
  <span className="leading-tight">
    <span className="block tabular-nums">{fechaParaMostrar(fecha)}</span>
    <span className="block text-xs font-normal capitalize text-slate-400">
      {diaDeLaSemana(fecha)}
    </span>
  </span>
);

const COLUMNAS: Columna<FilaDeGasto>[] = [
  { titulo: 'Fecha', ancho: 'minmax(0,0.8fr)', celda: (g) => <Fecha fecha={g.fecha} /> },
  {
    titulo: 'Qué',
    ancho: 'minmax(0,1.4fr)',
    celda: (g) => g.descripcion ?? <span className="text-slate-400">Sin descripción</span>,
  },
  {
    titulo: 'Categoría',
    celda: (g) => (
      <span className="inline-flex flex-col items-center gap-1">
        {g.categoria}
        <ConDetalle g={g} />
      </span>
    ),
  },
  { titulo: 'Proveedor', celda: (g) => g.proveedor ?? NADA },
  {
    titulo: 'Medio',
    ancho: 'minmax(0,1.5fr)',
    celda: (g) => (
      <Chip tono={tonoDelMedio(g.medio_de_pago)}>{nombreDeMedio(g.medio_de_pago)}</Chip>
    ),
  },
  { titulo: 'Origen', ancho: 'minmax(0,1.2fr)', celda: (g) => <Origen g={g} /> },
  {
    titulo: 'Estado',
    ancho: 'minmax(0,0.8fr)',
    celda: (g) => (g.anulado ? <Chip>Anulado</Chip> : <Chip tono="bien">Pagado</Chip>),
  },
  {
    titulo: 'Monto',
    celda: (g) => (
      <span
        className={
          g.anulado
            ? 'tabular-nums text-slate-400 line-through'
            : 'font-semibold tabular-nums text-slate-900'
        }
      >
        {formatearPesos(g.monto_centavos)}
      </span>
    ),
  },
];

function TarjetaDeGasto({ g, sinOrigen }: { g: FilaDeGasto; sinOrigen?: boolean }) {
  const { dia, mes } = fechaCorta(g.fecha);
  const conOrigen = !sinOrigen && Boolean(g.frecuencia || esDeCaja(g));
  // Sin nada que marcar no van chips: la fila queda como estaba.
  const conChips = conOrigen || marcaDeDetalle(g) !== null;
  return (
    <Fila
      href={`/admin/gastos/${g.id}`}
      apagada={g.anulado}
      ficha={<Ficha arriba={dia} abajo={mes} tono={g.anulado ? 'apagado' : 'violeta'} />}
      titulo={nombreDelGasto(g)}
      detalle={detalleDelGasto(g)}
      chips={
        conChips ? (
          <>
            {conOrigen ? <Origen g={g} /> : null}
            <ConDetalle g={g} />
          </>
        ) : undefined
      }
      derecha={<Monto valor={formatearPesos(g.monto_centavos)} tachado={g.anulado} />}
    />
  );
}

type PropsDePagados = {
  filas: FilaDeGasto[];
  vacio: string;
  /** Sin la columna Origen: en la ficha de un proveedor no dice nada (Santiago, 2026-11-24). */
  sinOrigen?: boolean;
};

/** Los gastos pagados del mes: columnas en la computadora y filas en el celular. */
export function TablaDePagados({ filas, vacio, sinOrigen }: PropsDePagados) {
  if (filas.length === 0) {
    return (
      <p className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-10 text-center text-sm text-slate-500 md:mx-7">
        {vacio}
      </p>
    );
  }
  return (
    <Tabla
      etiqueta="Gastos pagados"
      filas={filas}
      clave={(g) => g.id}
      columnas={sinOrigen ? COLUMNAS.filter((c) => c.titulo !== 'Origen') : COLUMNAS}
      enlace={(g) => `/admin/gastos/${g.id}`}
      apagada={(g) => g.anulado}
      tarjeta={(g) => <TarjetaDeGasto g={g} sinOrigen={sinOrigen} />}
    />
  );
}
