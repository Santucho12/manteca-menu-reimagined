import {
  ArrowLeftRight,
  Banknote,
  ClipboardList,
  CreditCard,
  QrCode,
  Receipt,
  type LucideIcon,
} from 'lucide-react';
import { Ficha, Fila } from '@/components/bento/Filas';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { Bloque } from '@/components/bento/Grilla';
import { Chip, Dato, Datos } from '@/components/bento/Pildoras';
import type { Cierre } from '@/lib/caja/consultas';
import { textoDelControl } from '@/lib/caja/controles';
import { diferenciaDeFondo, textoDeFondo, totalDeRetiros } from '@/lib/caja/fondo';
import { nombreDeMedio, textoDeDiferencia } from '@/lib/caja/pantalla';
import type { Medio } from '@/lib/caja/resultado';
import { nombreDelTurno } from '@/lib/caja/turnos';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { formatearPesos } from '@/lib/plata';
import { cn } from '@/lib/utils';

const ICONOS: Record<Medio, LucideIcon> = {
  efectivo: Banknote,
  credito: CreditCard,
  debito: CreditCard,
  qr: QrCode,
  transferencia: ArrowLeftRight,
};
const FONDOS = {
  cierra: 'from-emerald-500 to-emerald-700',
  con_diferencia: 'from-rose-500 to-rose-700',
  anulado: 'from-slate-400 to-slate-600',
};

/** El resultado, protagonista y del color de lo que pasó: verde si cierra, rojo si no, gris si se anuló. */
export function Resultado({ cierre }: { cierre: Cierre }) {
  const clave = cierre.anulado ? 'anulado' : cierre.estado;
  const texto = { cierra: 'Cierra', con_diferencia: 'Con diferencia', anulado: 'Anulado' }[clave];
  return (
    <section
      aria-label="Resultado"
      className={cn(
        'rounded-[28px] bg-gradient-to-br p-7 text-white shadow-[0_24px_50px_-24px_rgba(15,23,42,0.55)] md:col-span-6 xl:col-span-6',
        FONDOS[clave],
      )}
    >
      <p className="text-[13px] font-medium text-white/80">
        {fechaParaMostrar(cierre.fecha)} · {nombreDelTurno(cierre.turno)} · {cierre.persona}
      </p>
      <p className="mt-3 font-display text-5xl font-bold tracking-tight">{texto}</p>
      {cierre.anulado && cierre.motivoDeAnulacion ? (
        <p className="mt-3 text-sm text-white/90">Motivo: {cierre.motivoDeAnulacion}</p>
      ) : null}
    </section>
  );
}

const tonoDeMedio = (m: Cierre['medios'][number]) =>
  m.diferenciaCentavos === 0 ? 'bien' : m.fuera ? 'mal' : 'apagado';

/** Cada medio: lo contado contra lo que dicen las ventas del turno, y la diferencia. */
export function MedioPorMedio({ cierre }: { cierre: Cierre }) {
  return (
    <Bloque
      lleno
      ancho="dosTercios"
      titulo="Medio por medio"
      nota="Lo contado contra lo que dicen las ventas del turno."
      icono={Banknote}
      tono="violeta"
    >
      <Tabla
        etiqueta="Medios"
        filas={cierre.medios}
        clave={(m) => m.medio}
        columnas={COLUMNAS_DE_MEDIOS}
        tarjeta={(m) => (
          <Fila
            ficha={<Ficha icono={ICONOS[m.medio]} tono="violeta" />}
            titulo={nombreDeMedio(m.medio)}
            detalle={`Contado ${formatearPesos(m.declaradoCentavos)} · Esperado ${formatearPesos(m.esperadoCentavos)}`}
            derecha={<Chip tono={tonoDeMedio(m)}>{textoDeDiferencia(m.diferenciaCentavos)}</Chip>}
          />
        )}
      />
    </Bloque>
  );
}

const Pesos = ({ centavos }: { centavos: number }) => (
  <span className="tabular-nums">{formatearPesos(centavos)}</span>
);

const COLUMNAS_DE_MEDIOS: Columna<Cierre['medios'][number]>[] = [
  {
    titulo: 'Medio',
    ancho: 'minmax(0,1.3fr)',
    celda: (m) => {
      const Icono = ICONOS[m.medio];
      return (
        <span className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-full bg-violet-50 text-violet-600">
            <Icono size={15} aria-hidden="true" />
          </span>
          {nombreDeMedio(m.medio)}
        </span>
      );
    },
  },
  { titulo: 'Contado', celda: (m) => <Pesos centavos={m.declaradoCentavos} /> },
  { titulo: 'Esperado', celda: (m) => <Pesos centavos={m.esperadoCentavos} /> },
  {
    titulo: 'Diferencia',

    ancho: 'minmax(0,1.3fr)',
    celda: (m) => <Chip tono={tonoDeMedio(m)}>{textoDeDiferencia(m.diferenciaCentavos)}</Chip>,
  },
];

const COLUMNAS_DE_TIPOS: Columna<Cierre['controles'][number]>[] = [
  { titulo: 'Tipo de venta', ancho: 'minmax(0,1.2fr)', celda: (c) => c.tipo },
  { titulo: 'Facturado', celda: (c) => <Pesos centavos={c.anotadoCentavos} /> },
  { titulo: 'Cargado', celda: (c) => <Pesos centavos={c.cargadoCentavos} /> },
  {
    titulo: 'Resultado',

    ancho: 'minmax(0,1.5fr)',
    celda: (c) => <Chip tono={c.fuera ? 'mal' : 'bien'}>{textoDelControl(c)}</Chip>,
  },
];

/** Lo facturado en cada tipo controlado contra lo cargado en el sistema. */
export function TiposDelCierre({ cierre }: { cierre: Cierre }) {
  if (cierre.controles.length === 0) return null;
  return (
    <Bloque
      lleno
      ancho="dosTercios"
      titulo="Tipos de venta"
      nota="Lo facturado contra lo cargado."
      icono={Receipt}
      tono="naranja"
    >
      <Tabla
        etiqueta="Tipos de venta"
        filas={cierre.controles}
        clave={(c) => c.canalId}
        columnas={COLUMNAS_DE_TIPOS}
        tarjeta={(c) => (
          <Fila
            ficha={<Ficha icono={Receipt} tono="naranja" />}
            titulo={c.tipo}
            detalle={`Facturado ${formatearPesos(c.anotadoCentavos)} · Cargado ${formatearPesos(c.cargadoCentavos)}`}
            derecha={<Chip tono={c.fuera ? 'mal' : 'bien'}>{textoDelControl(c)}</Chip>}
          />
        )}
      />
    </Bloque>
  );
}

function Lista({ items }: { items: { clave: string; texto: string; monto: number }[] }) {
  if (items.length === 0) return <span className="font-normal text-slate-400">Ninguno</span>;
  return (
    <span className="flex flex-col items-end gap-1">
      {items.map((i) => (
        <span key={i.clave} className="tabular-nums">
          {i.texto} · {formatearPesos(i.monto)}
        </span>
      ))}
    </span>
  );
}

type PropsDeDatos = {
  cierre: Cierre;
  fondoAnteriorCentavos: number | null;
  postergaciones: string | null;
};

/** Lo demás del cierre, de arriba abajo. */
export function DatosDelCierre({ cierre, fondoAnteriorCentavos, postergaciones }: PropsDeDatos) {
  const fondo = diferenciaDeFondo(cierre.fondoInicialCentavos, fondoAnteriorCentavos);
  const retiros = cierre.retiros.map((r, i) => ({
    clave: String(i),
    texto: r.quien,
    monto: r.monto_centavos,
  }));
  const ingresos = cierre.ingresos.map((ing, i) => ({
    clave: String(i),
    texto: ing.detalle,
    monto: ing.monto_centavos,
  }));
  const gastos = cierre.gastos
    .filter((g) => !g.anulado)
    .map((g) => ({ clave: g.id, texto: g.descripcion ?? 'Gasto', monto: g.monto_centavos }));
  return (
    <Bloque ancho="tercio" titulo="Datos" icono={ClipboardList}>
      <Datos>
        <Dato titulo="Fondo inicial">
          <span className="tabular-nums">{formatearPesos(cierre.fondoInicialCentavos)}</span>
          {fondo ? (
            <span className="block text-xs font-medium text-rose-600">{textoDeFondo(fondo)}</span>
          ) : null}
        </Dato>
        <Dato titulo="Ingresos a la caja">
          <Lista items={ingresos} />
        </Dato>
        <Dato
          titulo={`Retiros${retiros.length ? ` (${formatearPesos(totalDeRetiros(cierre.retiros))})` : ''}`}
        >
          <Lista items={retiros} />
        </Dato>
        <Dato titulo="Gastos con la caja">
          <Lista items={gastos} />
        </Dato>
        <Dato titulo="Queda en caja">
          <span className="tabular-nums">{formatearPesos(cierre.quedaEnCajaCentavos)}</span>
        </Dato>
        {postergaciones ? <Dato titulo="Postergaciones">{postergaciones}</Dato> : null}
        {cierre.comentario ? (
          <Dato titulo="Comentario">
            <span className="whitespace-pre-line font-normal">{cierre.comentario}</span>
          </Dato>
        ) : null}
      </Datos>
    </Bloque>
  );
}
