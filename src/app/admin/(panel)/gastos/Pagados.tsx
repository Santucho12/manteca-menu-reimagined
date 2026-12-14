import { Banknote, Repeat } from 'lucide-react';
import { Ficha, Fila, Monto } from '@/components/bento/Filas';
import { Filtros, PildoraDeSeleccion } from '@/components/bento/Filtros';
import { MesDeLaLista } from '@/components/bento/MesDeLaLista';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { diaDeLaSemana } from '@/lib/caja/diaDeLaSemana';
import type { FilaDeGasto, OpcionDeCategoria } from '@/lib/gastos/consultas';
import { esDeCaja, marcaDeCaja } from '@/lib/gastos/deCaja';
import { categoriaElegida } from '@/lib/gastos/categoriaElegida';
import {
  detalleDelGasto,
  fechaCorta,
  nombreDelGasto,
  saldoUsadoDelGasto,
  vaPintadoDeMercaderia,
} from '@/lib/gastos/filas';
import { esElMesDeHoy } from '@/lib/gastos/meses';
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

/** El mes de Pagados, con flechas: no se pasa del mes de hoy. En la franja verde (pedido 198). */
export function MesConFlechas({ filtros, hoy }: PropsDelMes) {
  const ir = (mes: string) => enlaceDeGastos({ ...filtros, mes, pagina: 1 }, hoy);
  return <MesDeLaLista mes={filtros.mes} hoy={hoy} enlace={ir} sobreColor />;
}

/** La categoría, en una píldora: cada cambio vuelve a pedir la lista. */
export function FiltrosDePagados({
  filtros,
  hoy,
  categorias,
}: PropsDelMes & { categorias: OpcionDeCategoria[] }) {
  const ocultos: Record<string, string> = esElMesDeHoy(filtros.mes, hoy)
    ? {}
    : { mes: filtros.mes };
  // Cambiar la categoría no borra lo buscado (pedido 173).
  if (filtros.busqueda) ocultos.q = filtros.busqueda;
  return (
    <Filtros accion="/admin/gastos" ocultos={ocultos}>
      <PildoraDeSeleccion
        sobreColor
        name="categoria"
        etiqueta="Categoría"
        valor={categoriaElegida(filtros, categorias)}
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

/** Cada cuánto se repite un fijo, el cierre de caja del que salió, o que fue una única vez. */
function Frecuencia({ g }: { g: FilaDeGasto }) {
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
  return <span className="text-slate-500">Única vez</span>;
}

const FILA_DE_MERCADERIA = 'bg-teal-50/70 hover:bg-teal-50';

const filaPintada = (g: FilaDeGasto) => (vaPintadoDeMercaderia(g) ? FILA_DE_MERCADERIA : undefined);

function Categoria({ g }: { g: FilaDeGasto }) {
  return vaPintadoDeMercaderia(g) ? (
    <Chip tono="turquesa" className="bg-teal-100">
      {g.categoria}
    </Chip>
  ) : (
    g.categoria
  );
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
    celda: (g) => <Categoria g={g} />,
  },
  { titulo: 'Proveedor', celda: (g) => g.proveedor ?? NADA },
  { titulo: 'Factura', celda: (g) => g.comprobante ?? NADA },
  {
    titulo: 'Medio',
    ancho: 'minmax(0,1.5fr)',
    celda: (g) => (
      <Chip tono={tonoDelMedio(g.medio_de_pago)}>{nombreDeMedio(g.medio_de_pago)}</Chip>
    ),
  },
  { titulo: 'Frecuencia', ancho: 'minmax(0,1.2fr)', celda: (g) => <Frecuencia g={g} /> },
  {
    titulo: 'Monto',
    // Sin la columna Estado (pedido 177): lo anulado lo dice debajo del monto tachado.
    celda: (g) => (
      <span className="inline-flex flex-col items-center gap-1">
        <span
          className={
            g.anulado
              ? 'tabular-nums text-slate-400 line-through'
              : 'font-semibold tabular-nums text-slate-900'
          }
        >
          {formatearPesos(g.monto_centavos)}
        </span>
        {g.anulado ? <Chip>Anulado</Chip> : null}
      </span>
    ),
  },
];

/** Lo pagado usando saldo a favor lo dice debajo, en verde como el saldo (pedido 223). */
function saldoUsadoEnLaTabla(g: FilaDeGasto) {
  const texto = saldoUsadoDelGasto(g);
  return texto ? <p className="text-right text-xs font-medium text-emerald-700">{texto}</p> : null;
}

function TarjetaDeGasto({ g, sinFrecuencia }: { g: FilaDeGasto; sinFrecuencia?: boolean }) {
  const { dia, mes } = fechaCorta(g.fecha);
  const conFrecuencia = !sinFrecuencia && Boolean(g.frecuencia || esDeCaja(g));
  const saldoUsado = saldoUsadoDelGasto(g);
  return (
    <Fila
      href={`/admin/gastos/${g.id}`}
      apagada={g.anulado}
      className={filaPintada(g)}
      ficha={
        <Ficha
          arriba={dia}
          abajo={mes}
          tono={g.anulado ? 'apagado' : g.mercaderia ? 'turquesa' : 'violeta'}
        />
      }
      titulo={nombreDelGasto(g)}
      detalle={
        <>
          {detalleDelGasto(g)}
          {saldoUsado ? (
            <span className="block font-medium text-emerald-700">{saldoUsado}</span>
          ) : null}
        </>
      }
      // Lo anulado lo dice también en el celular, no solo con el gris y el tachado (pedido 211).
      chips={
        g.anulado || conFrecuencia ? (
          <>
            {g.anulado ? <Chip>Anulado</Chip> : null}
            {conFrecuencia ? <Frecuencia g={g} /> : null}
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
  /** Sin la columna Frecuencia: en la ficha de un proveedor no dice nada (Santiago, 2026-11-24). */
  sinFrecuencia?: boolean;
};

/** Los gastos pagados del mes: columnas en la computadora y filas en el celular. */
export function TablaDePagados({ filas, vacio, sinFrecuencia }: PropsDePagados) {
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
      columnas={sinFrecuencia ? COLUMNAS.filter((c) => c.titulo !== 'Frecuencia') : COLUMNAS}
      enlace={(g) => `/admin/gastos/${g.id}`}
      apagada={(g) => g.anulado}
      clase={filaPintada}
      debajo={saldoUsadoEnLaTabla}
      tarjeta={(g) => <TarjetaDeGasto g={g} sinFrecuencia={sinFrecuencia} />}
    />
  );
}
