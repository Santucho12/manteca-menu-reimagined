import { ListChecks, Tag } from 'lucide-react';
import { Ficha, Fila } from '@/components/bento/Filas';
import { Bloque } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import type { CambioDePrecio } from '@/lib/menu/aumento';
import { cantidadDeResultados } from '@/lib/panel/lista';
import { diferenciaDeAumento } from '@/lib/menu/diferenciaDeAumento';
import { formatearPesosEnteros } from '@/lib/plata';

const queEs = (c: CambioDePrecio) => c.producto ?? `${c.categoria} · precio para todos`;

function Diferencia({ c }: { c: CambioDePrecio }) {
  const { texto, tono } = diferenciaDeAumento(c);
  return <Chip tono={tono}>{texto}</Chip>;
}

const COLUMNAS: Columna<CambioDePrecio>[] = [
  {
    titulo: 'Qué',
    ancho: 'minmax(0,1.6fr)',
    celda: (c) => (
      <>
        {queEs(c)} {c.oculto ? <Chip>Oculto</Chip> : null}
      </>
    ),
  },
  { titulo: 'Forma', celda: (c) => c.presentacion },
  {
    titulo: 'Ahora',
    celda: (c) => <span className="tabular-nums">{formatearPesosEnteros(c.montoCentavos)}</span>,
  },
  {
    titulo: 'Queda',
    celda: (c) => (
      <span className="font-semibold tabular-nums text-emerald-700">
        {formatearPesosEnteros(c.nuevoCentavos)}
      </span>
    ),
  },
  { titulo: 'Diferencia', celda: (c) => <Diferencia c={c} /> },
];

/** Cada precio que toca el aumento: cuánto está y cuánto queda. */
export function TablaDeCambios({ cambios }: { cambios: CambioDePrecio[] }) {
  return (
    <Bloque
      lleno
      titulo="Cómo quedan los precios"
      nota="Mirá cada cambio antes de aplicarlo: no hay deshacer."
      icono={ListChecks}
      tono="bien"
      accion={<Chip tono="bien">{cantidadDeResultados(cambios.length)}</Chip>}
    >
      {cambios.length === 0 ? (
        <p className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-8 text-center text-sm text-slate-500 md:mx-7">
          No hay precios para aumentar en ese alcance.
        </p>
      ) : (
        <Tabla
          etiqueta="Cambios de precio"
          filas={cambios}
          clave={(c) => c.id}
          columnas={COLUMNAS}
          tarjeta={(c) => (
            <Fila
              ficha={<Ficha icono={Tag} tono="bien" />}
              titulo={queEs(c)}
              detalle={`${c.presentacion}: ${formatearPesosEnteros(c.montoCentavos)} → ${formatearPesosEnteros(c.nuevoCentavos)}`}
              chips={c.oculto ? <Chip>Oculto</Chip> : undefined}
            />
          )}
        />
      )}
    </Bloque>
  );
}
