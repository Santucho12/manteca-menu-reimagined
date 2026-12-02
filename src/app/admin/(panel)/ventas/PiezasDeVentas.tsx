import {
  ArrowLeftRight,
  Banknote,
  CreditCard,
  Pencil,
  QrCode,
  Receipt,
  Store,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { Chip, Vacio } from '@/components/bento/Pildoras';
import { Ficha, Fila, Monto } from '@/components/bento/Filas';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { Filtros, PildoraDeSeleccion } from '@/components/bento/Filtros';
import { PildoraDePeriodo } from '@/components/bento/Periodo';
import { nombreDeMedio } from '@/lib/caja/pantalla';
import { MEDIOS, type MedioDeVenta } from '@/lib/caja/resultado';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { tonoDelMedio, tonoDelTipo } from '@/lib/panel/tonosDeLaRegla';
import { formatearPesos } from '@/lib/plata';
import type { FilaDeVenta } from '@/lib/ventas/consultas';
import { corteDeTurno, type CorteDeTurno } from '@/lib/ventas/cortesDeTurno';
import { cn } from '@/lib/utils';
import {
  ESTADOS_DE_LISTA,
  estadoDeVenta,
  horaDeVenta,
  totalSinDescuento,
  type FiltrosDeVentas as LosFiltros,
} from '@/lib/ventas/pantalla';
import { textoDelDescuento } from '@/lib/ventas/porCantidad';

type Opcion = { id: string; nombre: string };
const todos = (texto: string) => ({ valor: '', texto });
const ESTADOS = { cerrada: 'Cerradas', anulada: 'Anuladas' };

/** Las fechas y los filtros, en píldoras; un filtro elegido se pinta oscuro. */
export function FiltrosDeVentas({
  filtros,
  tipos,
  personas,
  hoy,
}: {
  filtros: LosFiltros;
  tipos: Opcion[];
  personas: Opcion[];
  hoy: string;
}) {
  return (
    <Filtros accion="/admin/ventas">
      <PildoraDePeriodo desde={filtros.desde} hasta={filtros.hasta} hoy={hoy} />
      <PildoraDeSeleccion
        name="medio"
        etiqueta="Medio de pago"
        valor={filtros.medio ?? ''}
        opciones={[
          todos('Todos los medios'),
          ...MEDIOS.map((m) => ({ valor: m, texto: nombreDeMedio(m) })),
        ]}
      />
      <PildoraDeSeleccion
        name="tipo"
        etiqueta="Tipo de venta"
        valor={filtros.tipo ?? ''}
        opciones={[
          todos('Todos los tipos'),
          ...tipos.map((t) => ({ valor: t.id, texto: t.nombre })),
        ]}
      />
      <PildoraDeSeleccion
        name="persona"
        etiqueta="Empleado"
        valor={filtros.persona ?? ''}
        opciones={[
          todos('Todos los empleados'),
          ...personas.map((p) => ({ valor: p.id, texto: p.nombre })),
        ]}
      />
      <PildoraDeSeleccion
        name="estado"
        etiqueta="Estado"
        valor={filtros.estado ?? ''}
        opciones={[
          todos('Todos los estados'),
          ...ESTADOS_DE_LISTA.map((e) => ({ valor: e, texto: ESTADOS[e] })),
        ]}
      />
    </Filtros>
  );
}

const ICONOS: Record<MedioDeVenta, LucideIcon> = {
  efectivo: Banknote,
  credito: CreditCard,
  debito: CreditCard,
  qr: QrCode,
  transferencia: ArrowLeftRight,
  fuera_de_caja: Store,
};

/** Cómo se cobró: cada medio con su ícono y su tono. */
export function ChipsDeMedios({ medios }: { medios: MedioDeVenta[] }) {
  return medios.map((m) => (
    <Chip key={m} tono={tonoDelMedio(m)} icono={ICONOS[m]}>
      {nombreDeMedio(m)}
    </Chip>
  ));
}

const noCuenta = (v: FilaDeVenta) => v.anulado || v.estado !== 'cerrada';

/** Lo que sumaba antes del descuento, tachado (Santiago, 2026-11-21). */
const Antes = ({ centavos }: { centavos: number }) => (
  <s className="text-xs tabular-nums text-slate-400">
    <span className="sr-only">Sin descuento: </span>
    {formatearPesos(centavos)}
  </s>
);

/** El total; con descuento, lo que sumaba tachado y lo cobrado al lado. Anulada, todo tachado. */
function Total({ v }: { v: FilaDeVenta }) {
  if (noCuenta(v)) {
    return (
      <span className="tabular-nums text-slate-400 line-through">
        {formatearPesos(v.total_centavos)}
      </span>
    );
  }
  const antes = totalSinDescuento(v);
  return (
    <span className="flex flex-wrap items-baseline justify-center gap-x-2">
      {antes === null ? null : <Antes centavos={antes} />}
      <span className="font-semibold tabular-nums text-slate-900">
        {formatearPesos(v.total_centavos)}
      </span>
    </span>
  );
}

function FilaDeVenta({ v, tipos }: { v: FilaDeVenta; tipos: string[] }) {
  const hora = horaDeVenta(v.fecha, v.cerrada_en);
  const descuento = v.descuento_centavos
    ? textoDelDescuento(v.descuento_centavos, v.descuento_porcentaje, v.descuento_tipo)
    : undefined;
  return (
    <Fila
      href={`/admin/ventas/${v.id}`}
      apagada={noCuenta(v)}
      ficha={
        <Ficha
          arriba={hora ?? '—'}
          abajo={fechaParaMostrar(v.fecha).slice(0, 5)}
          tono={noCuenta(v) || !v.canal ? 'apagado' : tonoDelTipo(v.canal, tipos)}
        />
      }
      titulo={v.canal ?? 'Venta'}
      detalle={`Cobró ${v.cargada_por ?? 'el sistema'}`}
      chips={
        <>
          <ChipsDeMedios medios={v.medios} />
          {noCuenta(v) ? <Chip tono="apagado">{estadoDeVenta(v)}</Chip> : null}
          {v.editada ? (
            <Chip tono="azul" icono={Pencil}>
              Editada
            </Chip>
          ) : null}
        </>
      }
      derecha={
        <Monto
          valor={formatearPesos(v.total_centavos)}
          tachado={noCuenta(v)}
          nota={
            descuento && !noCuenta(v) ? (
              <>
                <Antes centavos={totalSinDescuento(v)!} />{' '}
                <span className="text-rose-600">{descuento}</span>
              </>
            ) : undefined
          }
        />
      }
    />
  );
}

const Fecha = ({ v }: { v: FilaDeVenta }) => (
  <span className="leading-tight">
    <span className="block">{fechaParaMostrar(v.fecha)}</span>
    <span className="block text-xs font-normal text-slate-400">
      {horaDeVenta(v.fecha, v.cerrada_en) ?? '—'}
    </span>
  </span>
);

const Estado = ({ v }: { v: FilaDeVenta }) => (
  <span className="flex flex-wrap justify-center gap-1.5">
    <Chip tono={noCuenta(v) ? 'apagado' : 'bien'}>{estadoDeVenta(v)}</Chip>
    {v.editada ? (
      <Chip tono="azul" icono={Pencil}>
        Editada
      </Chip>
    ) : null}
  </span>
);

const Descuento = ({ v }: { v: FilaDeVenta }) =>
  v.descuento_centavos ? (
    <span className="text-[13px] font-semibold text-rose-600">
      {textoDelDescuento(v.descuento_centavos, v.descuento_porcentaje, v.descuento_tipo)}
    </span>
  ) : (
    <span className="text-slate-300">—</span>
  );

const columnas = (tipos: string[]): Columna<FilaDeVenta>[] => [
  { titulo: 'Fecha', ancho: 'minmax(0,0.9fr)', celda: (v) => <Fecha v={v} /> },
  {
    titulo: 'Tipo de venta',
    celda: (v) => (v.canal ? <Chip tono={tonoDelTipo(v.canal, tipos)}>{v.canal}</Chip> : '—'),
  },
  { titulo: 'Cobró', celda: (v) => v.cargada_por ?? 'El sistema' },
  {
    titulo: 'Medio',
    ancho: 'minmax(0,1.3fr)',
    celda: (v) => (
      <span className="flex flex-wrap justify-center gap-1.5">
        <ChipsDeMedios medios={v.medios} />
      </span>
    ),
  },
  { titulo: 'Descuento', ancho: 'minmax(0,1.1fr)', celda: (v) => <Descuento v={v} /> },
  { titulo: 'Estado', celda: (v) => <Estado v={v} /> },
  { titulo: 'Total', ancho: 'minmax(0,1.3fr)', celda: (v) => <Total v={v} /> },
];

/** La franja que marca a qué cierre entran las ventas de abajo, o que su turno sigue sin cerrar. */
function FranjaDeTurno({ corte }: { corte: CorteDeTurno | null }) {
  if (!corte) return null;
  const clases = cn(
    'flex items-center gap-2 px-3 pb-1 pt-4 text-[8px] font-semibold uppercase tracking-wider',
    'text-slate-300',
  );
  const contenido = (
    <>
      <span aria-hidden="true" className="h-px flex-1 bg-current opacity-20" />
      <span>{corte.texto}</span>
      <span aria-hidden="true" className="h-px flex-1 bg-current opacity-20" />
    </>
  );
  return corte.enlace ? (
    <Link href={corte.enlace} role="presentation" className={clases}>
      {contenido}
    </Link>
  ) : (
    <div role="presentation" className={clases}>
      {contenido}
    </div>
  );
}

type PropsDeLaLista = {
  filas: FilaDeVenta[];
  tipos?: string[];
  /** Qué decir si no hay ventas: la lista de Caja no tiene fechas ni filtros (pedido 206). */
  vacia?: string;
};

/** Las ventas: columnas en la computadora, filas en el celular; un toque abre la venta. */
export function ListaDeVentas({
  filas,
  tipos = [],
  vacia = 'Probá con otras fechas o sacá algún filtro.',
}: PropsDeLaLista) {
  if (filas.length === 0)
    return <Vacio enTarjeta icono={Receipt} titulo="No hay ventas" texto={vacia} />;
  return (
    <Tabla
      etiqueta="Ventas"
      filas={filas}
      clave={(v) => v.id}
      columnas={columnas(tipos)}
      enlace={(v) => `/admin/ventas/${v.id}`}
      apagada={noCuenta}
      franja={(v, anterior) => <FranjaDeTurno corte={corteDeTurno(anterior, v)} />}
      tarjeta={(v) => <FilaDeVenta v={v} tipos={tipos} />}
    />
  );
}
