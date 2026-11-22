import { Repeat } from 'lucide-react';
import { Ficha, Fila, Monto } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { nombreDelGasto } from '@/lib/gastos/filas';
import { fechaParaMostrar, nombreDeFrecuencia } from '@/lib/gastos/pantalla';
import type { FilaDeFijo } from '@/lib/gastos/tablero';
import { tonoDeFrecuencia } from '@/lib/panel/tonosDeLaRegla';
import { formatearPesos } from '@/lib/plata';

const NADA = <span className="text-slate-300">—</span>;

const Frecuencia = ({ fila }: { fila: FilaDeFijo }) => (
  <Chip tono={tonoDeFrecuencia(fila.fijo.frecuencia)} icono={Repeat}>
    {nombreDeFrecuencia(fila.fijo.frecuencia)}
  </Chip>
);

const COLUMNAS: Columna<FilaDeFijo>[] = [
  { titulo: 'Qué', ancho: 'minmax(0,1.4fr)', celda: (f) => nombreDelGasto(f.fijo) },
  { titulo: 'Categoría', celda: (f) => f.fijo.categoria },
  { titulo: 'Cada cuánto', ancho: 'minmax(0,1.2fr)', celda: (f) => <Frecuencia fila={f} /> },
  {
    titulo: 'Próximo pago',
    celda: (f) =>
      f.proximo ? <span className="tabular-nums">{fechaParaMostrar(f.proximo)}</span> : NADA,
  },
  {
    titulo: 'Monto',
    celda: (f) => (
      <span className="font-semibold tabular-nums text-slate-900">
        {formatearPesos(f.fijo.monto_centavos)}
      </span>
    ),
  },
  {
    titulo: 'Estado',
    ancho: 'minmax(0,0.8fr)',
    celda: (f) => (f.fijo.activo ? <Chip tono="bien">Activo</Chip> : <Chip>Pausado</Chip>),
  },
];

function TarjetaDeFijo({ fila }: { fila: FilaDeFijo }) {
  const { fijo, proximo } = fila;
  return (
    <Fila
      href={`/admin/gastos/fijos/${fijo.id}`}
      apagada={!fijo.activo}
      ficha={
        <Ficha icono={Repeat} tono={fijo.activo ? tonoDeFrecuencia(fijo.frecuencia) : 'apagado'} />
      }
      titulo={nombreDelGasto(fijo)}
      detalle={proximo ? `Próximo pago: ${fechaParaMostrar(proximo)}` : 'Pausado'}
      chips={<Frecuencia fila={fila} />}
      derecha={<Monto valor={formatearPesos(fijo.monto_centavos)} />}
    />
  );
}

/** Los gastos que se cargan solos: cada cuánto, el próximo pago y si están activos o pausados. */
export function TablaDeFijos({ filas }: { filas: FilaDeFijo[] }) {
  if (filas.length === 0) {
    return (
      <p className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-10 text-center text-sm text-slate-500 md:mx-7">
        Todavía no hay gastos fijos. Cargá un gasto y elegí cada cuánto se repite.
      </p>
    );
  }
  return (
    <Tabla
      etiqueta="Gastos fijos"
      filas={filas}
      clave={(f) => f.fijo.id}
      columnas={COLUMNAS}
      enlace={(f) => `/admin/gastos/fijos/${f.fijo.id}`}
      apagada={(f) => !f.fijo.activo}
      tarjeta={(f) => <TarjetaDeFijo fila={f} />}
    />
  );
}
