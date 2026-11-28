import { AlertTriangle, ArrowDownUp, SunMoon, TrendingDown, TrendingUp, Users } from 'lucide-react';
import { Cifra } from '@/components/bento/Cifra';
import { Fila } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { formatearPesos } from '@/lib/plata';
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
  { titulo: 'Turno', celda: (t) => t.nombre },
  { titulo: 'Cierres', celda: (t) => numero(t.cierres) },
  { titulo: 'Con diferencia', celda: (t) => numero(t.conDiferencia) },
  { titulo: 'Faltó', celda: (t) => <Diferencia centavos={t.faltanteCentavos} /> },
  { titulo: 'Sobró', celda: (t) => <Diferencia centavos={t.sobranteCentavos} /> },
];

/** Mediodía contra Noche: en cuál de los dos turnos no cierra. */
export function CajaPorTurno({ cierres }: { cierres: CierreDelReporte[] }) {
  return (
    <BloqueDeReporte titulo="Por turno" icono={SunMoon} tono="violeta">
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
  { titulo: 'Persona', ancho: 'minmax(0,1.4fr)', celda: (p) => p.persona },
  { titulo: 'Ventas', celda: (p) => numero(p.ventas) },
  { titulo: 'Cobró', celda: (p) => pesos(p.montoCentavos) },
  { titulo: 'Ticket', celda: (p) => pesos(p.ticketCentavos) },
  { titulo: 'Descontó', celda: (p) => pesos(p.descuentoCentavos) },
  { titulo: 'Anuladas', celda: (p) => numero(p.anuladas) },
  { titulo: 'Editó', celda: (p) => numero(p.editadas) },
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
