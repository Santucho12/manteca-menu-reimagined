import { AlertTriangle, ArrowDownUp, SunMoon, TrendingDown, TrendingUp, Users } from 'lucide-react';
import { Cifra } from '@/components/bento/Cifra';
import { Fila } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { colorDePersona } from '@/lib/panel/coloresDelSistema';
import { formatearPesos } from '@/lib/plata';
import { conDiferencia, tonoSiHay } from '@/lib/reportes/coloresDeCaja';
import { cn } from '@/lib/utils';
import { cifrasDeCaja, porTurno, type CierreDelReporte } from '@/lib/reportes/caja';
import type { FilaDePersona } from '@/lib/reportes/personas';
import { BloqueDeReporte } from './Partes';

const numero = (n: number) => <span className="tabular-nums">{n}</span>;
const pesos = (c: number | null) => (
  <span className="tabular-nums">{c === null ? '—' : formatearPesos(c)}</span>
);
/** Lo que faltó o sobró: en rojo si hay, en gris si no. */
const Diferencia = ({ centavos }: { centavos: number }) =>
  centavos ? <Chip tono="mal">{formatearPesos(centavos)}</Chip> : <Chip>—</Chip>;

/** La persona con su inicial en un círculo de su color, siempre el mismo para el mismo nombre. */
export function PersonaConInicial({ nombre }: { nombre: string }) {
  return (
    <span className="flex w-44 max-w-full items-center justify-start gap-2 text-left">
      <span
        aria-hidden="true"
        className={cn(
          'grid size-7 shrink-0 place-items-center rounded-full border text-[11px] font-bold uppercase',
          colorDePersona(nombre),
        )}
      >
        {nombre.charAt(0)}
      </span>
      <span className="truncate">{nombre}</span>
    </span>
  );
}

/** Una cuenta que importa si no es cero: en una pastilla de su color; en cero, gris. */
const Cuenta = ({ n, tono }: { n: number; tono: 'mal' | 'azul' | 'naranja' | 'bien' }) => (
  <Chip tono={tonoSiHay(n, tono)}>{n}</Chip>
);

/** Las cifras de arriba: cuántos cierres no cerraron, lo que faltó y sobró, y lo que salió. */
export function CifrasDeCaja({ cierres }: { cierres: CierreDelReporte[] }) {
  const c = cifrasDeCaja(cierres);
  const salio = `Ingresos ${formatearPesos(c.ingresosCentavos)} · gastos de la caja ${formatearPesos(c.gastosCentavos)}`;
  return (
    <>
      <Cifra
        etiqueta="Cierres con diferencia"
        valor={`${c.conDiferencia} de ${c.cierres}`}
        nota="Algún medio pasa la tolerancia"
        icono={AlertTriangle}
        tono={c.conDiferencia ? 'mal' : 'bien'}
      />
      <Cifra
        etiqueta="Faltó"
        valor={formatearPesos(c.faltanteCentavos)}
        icono={TrendingDown}
        tono="mal"
      />
      <Cifra
        etiqueta="Sobró"
        valor={formatearPesos(c.sobranteCentavos)}
        icono={TrendingUp}
        tono="mal"
      />
      <Cifra
        etiqueta="Retiros"
        valor={formatearPesos(c.retirosCentavos)}
        nota={salio}
        icono={ArrowDownUp}
        tono="violeta"
      />
    </>
  );
}

type Turno = ReturnType<typeof porTurno>[number];
const COLUMNAS_DE_TURNO: Columna<Turno>[] = [
  {
    titulo: 'Turno',
    celda: (t) => <span className="font-semibold text-slate-900">{t.nombre}</span>,
  },
  { titulo: 'Cierres', celda: (t) => numero(t.cierres) },
  {
    titulo: 'Con diferencia',
    celda: (t) => {
      const d = conDiferencia(t.cierres, t.conDiferencia);
      return <Chip tono={d.tono}>{d.texto}</Chip>;
    },
  },
  { titulo: 'Faltó', celda: (t) => <Diferencia centavos={t.faltanteCentavos} /> },
  { titulo: 'Sobró', celda: (t) => <Diferencia centavos={t.sobranteCentavos} /> },
];

/** Mediodía contra Noche: en cuál de los dos turnos no cierra. */
export function CajaPorTurno({ cierres }: { cierres: CierreDelReporte[] }) {
  return (
    <BloqueDeReporte
      titulo="Por turno"
      nota="Los cierres de cada turno y lo que faltó o sobró en ellos."
      icono={SunMoon}
      tono="naranja"
    >
      <Tabla
        etiqueta="Por turno"
        filas={porTurno(cierres)}
        clave={(t) => String(t.turno)}
        columnas={COLUMNAS_DE_TURNO}
        tarjeta={(t) => (
          <Fila
            ficha={null}
            titulo={t.nombre}
            detalle={`${t.cierres} cierres · ${t.conDiferencia} con diferencia`}
            chips={
              t.faltanteCentavos ? (
                <Chip tono="mal">faltó {formatearPesos(t.faltanteCentavos)}</Chip>
              ) : null
            }
          />
        )}
      />
    </BloqueDeReporte>
  );
}

const COLUMNAS_DE_PERSONA: Columna<FilaDePersona>[] = [
  {
    titulo: 'Persona',
    ancho: 'minmax(0,1.4fr)',
    celda: (p) => <PersonaConInicial nombre={p.persona} />,
  },
  { titulo: 'Ventas', celda: (p) => numero(p.ventas) },
  {
    titulo: 'Cobró',
    celda: (p) => (
      <span className="font-semibold tabular-nums text-slate-900">
        {formatearPesos(p.montoCentavos)}
      </span>
    ),
  },
  { titulo: 'Ticket promedio', celda: (p) => pesos(p.ticketCentavos) },
  {
    titulo: 'Descontó',
    celda: (p) =>
      p.descuentoCentavos ? (
        <Chip tono="naranja">{formatearPesos(p.descuentoCentavos)}</Chip>
      ) : (
        <Chip>—</Chip>
      ),
  },
  { titulo: 'Anuladas', celda: (p) => <Cuenta n={p.anuladas} tono="mal" /> },
  { titulo: 'Editó', celda: (p) => <Cuenta n={p.editadas} tono="azul" /> },
  { titulo: 'Cierres', celda: (p) => numero(p.cierres) },
  { titulo: 'Faltó', celda: (p) => <Diferencia centavos={p.faltanteCentavos} /> },
  { titulo: 'Sobró', celda: (p) => <Diferencia centavos={p.sobranteCentavos} /> },
];

/** Cada persona: lo que cobró, sus descuentos, sus ventas anuladas, lo que editó y su caja. */
export function PorPersona({ filas }: { filas: FilaDePersona[] }) {
  return (
    <BloqueDeReporte
      titulo="Por persona"
      nota="Anuladas son las ventas que cobró y después se anularon; Editó, las que corrigió."
      icono={Users}
      tono="violeta"
    >
      <Tabla
        etiqueta="Por persona"
        filas={filas}
        clave={(p) => p.clave}
        columnas={COLUMNAS_DE_PERSONA}
        tarjeta={(p) => (
          <Fila
            ficha={null}
            titulo={p.persona}
            detalle={`cobró ${formatearPesos(p.montoCentavos)} · ${p.cierres} cierres`}
            chips={
              p.faltanteCentavos ? (
                <Chip tono="mal">faltó {formatearPesos(p.faltanteCentavos)}</Chip>
              ) : null
            }
          />
        )}
      />
    </BloqueDeReporte>
  );
}
