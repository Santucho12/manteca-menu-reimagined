import { HandCoins } from 'lucide-react';
import { Fila } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { formatearPesos } from '@/lib/plata';
import { filasDelBloque } from '@/lib/reportes/bloques';
import {
  descuentosPorMotivo,
  lineasNoCobradas,
  totalesNoCobrados,
  type NoCobradoLeido,
} from '@/lib/reportes/noCobrado';
import type { PeriodosDelReporte } from '@/lib/reportes/periodos';
import { BloqueDeReporte, VerTodos } from './Partes';

type Linea = ReturnType<typeof lineasNoCobradas>[number];
type Motivo = ReturnType<typeof descuentosPorMotivo>[number];

const COLUMNAS: Columna<Linea>[] = [
  {
    titulo: 'Venta',
    celda: (l) => (
      <span className="leading-tight tabular-nums">
        <span className="block">{l.fecha}</span>
        <span className="block text-[11px] font-normal text-slate-400">{l.hora ?? 'sin hora'}</span>
      </span>
    ),
  },
  { titulo: 'Cobró', celda: (l) => l.persona },
  { titulo: 'Qué pasó', ancho: 'minmax(0,2.6fr)', celda: (l) => l.detalle.join(' · ') },
  {
    titulo: 'Monto',
    celda: (l) => (
      <span className="font-semibold tabular-nums text-slate-900">
        {formatearPesos(l.montoCentavos)}
      </span>
    ),
  },
];

const COLUMNAS_DE_MOTIVO: Columna<Motivo>[] = [
  { titulo: 'Motivo del descuento', ancho: 'minmax(0,2fr)', celda: (m) => m.motivo },
  { titulo: 'Ventas', celda: (m) => <span className="tabular-nums">{m.ventas}</span> },
  {
    titulo: 'Descontado',
    celda: (m) => <span className="tabular-nums">{formatearPesos(m.montoCentavos)}</span>,
  },
];

function Resumen({ filas }: { filas: NoCobradoLeido[] }) {
  const t = totalesNoCobrados(filas);
  return (
    <div className="flex flex-wrap gap-2 px-6 pb-4 md:px-7">
      <Chip tono="mal">
        Descuentos {formatearPesos(t.descuentoCentavos)} ({t.descuentos})
      </Chip>
      <Chip tono="mal">
        Precios bajados {formatearPesos(t.bajadoCentavos)} ({t.bajados})
      </Chip>
      <Chip tono="mal">
        Anuladas {formatearPesos(t.anuladoCentavos)} ({t.anuladas})
      </Chip>
      <Chip tono="azul">Editadas {t.editadas}</Chip>
    </div>
  );
}

type Props = { filas: NoCobradoLeido[]; ruta: string; periodos: PeriodosDelReporte };

/** Descuentos, precios bajados a mano, anuladas y editadas, cada una con quién y por qué. */
export function LoQueNoSeCobro({ filas, ruta, periodos }: Props) {
  const lineas = filasDelBloque(lineasNoCobradas(filas), periodos.abrir === 'no-cobrado');
  const motivos = descuentosPorMotivo(filas);
  return (
    <BloqueDeReporte
      titulo="Lo que se dejó de cobrar"
      nota="Los precios bajados se comparan con el precio que tenía el menú al cobrar."
      icono={HandCoins}
      tono="mal"
    >
      <Resumen filas={filas} />
      {motivos.length ? (
        <Tabla
          etiqueta="Descuentos por motivo"
          filas={motivos}
          clave={(m) => m.clave || 'sin-motivo'}
          columnas={COLUMNAS_DE_MOTIVO}
          tarjeta={(m) => (
            <Fila
              ficha={null}
              titulo={m.motivo}
              detalle={`${m.ventas} · ${formatearPesos(m.montoCentavos)}`}
            />
          )}
        />
      ) : null}
      <Tabla
        etiqueta="Ventas con algo sin cobrar"
        filas={lineas.filas}
        clave={(l) => l.clave}
        columnas={COLUMNAS}
        enlace={(l) => `/admin/ventas/${l.clave}`}
        tarjeta={(l) => (
          <Fila
            href={`/admin/ventas/${l.clave}`}
            ficha={null}
            titulo={`${l.fecha} · ${l.persona}`}
            // Una línea por cosa, y que se lean enteras: el detalle de una fila se corta.
            chips={l.detalle.map((d) => (
              <span key={d} className="block w-full text-[13px] leading-snug text-slate-500">
                {d}
              </span>
            ))}
          />
        )}
      />
      <VerTodos
        ruta={ruta}
        periodos={periodos}
        bloque="no-cobrado"
        escondidas={lineas.escondidas}
        total={filas.length}
      />
    </BloqueDeReporte>
  );
}
