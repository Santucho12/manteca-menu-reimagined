import { Package } from 'lucide-react';
import { Ficha, Fila, Monto } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import type { FilaDeLaLista, FiltrosDeInsumos } from '@/lib/materia-prima/consultas';
import { costoParaMostrar, textoDelOrigen } from '@/lib/materia-prima/costo';
import { textoDeUnidad, vacioDeInsumos } from '@/lib/materia-prima/pantalla';

const enlaceDe = (f: FilaDeLaLista) => `/admin/materia-prima/${f.id}`;
const costo = (f: FilaDeLaLista) => costoParaMostrar(f.costo_por_unidad, f.unidad_de_uso);

// De una compra, verde; de referencia, gris; sin precio, rojo: así se ve qué falta cargar.
const tonoDelOrigen = (f: FilaDeLaLista) =>
  f.origen === 'compra' ? 'bien' : f.origen === 'referencia' ? 'apagado' : 'mal';

const Origen = ({ fila }: { fila: FilaDeLaLista }) => (
  <Chip tono={tonoDelOrigen(fila)}>{textoDelOrigen(fila.origen, fila.fecha_origen)}</Chip>
);

const COLUMNAS: Columna<FilaDeLaLista>[] = [
  { titulo: 'Insumo', ancho: 'minmax(0,1.5fr)', celda: (f) => f.nombre },
  { titulo: 'En qué se mide', celda: (f) => textoDeUnidad(f.unidad_de_uso) },
  {
    titulo: 'Costo hoy',
    celda: (f) => (
      <span className="font-semibold tabular-nums text-slate-900">
        {costo(f) ?? <span className="font-normal text-slate-300">—</span>}
      </span>
    ),
  },
  { titulo: 'De dónde sale', ancho: 'minmax(0,1.2fr)', celda: (f) => <Origen fila={f} /> },
  {
    titulo: 'En recetas',
    ancho: 'minmax(0,0.8fr)',
    celda: (f) => <span className="tabular-nums">{f.recetas}</span>,
  },
];

function TarjetaDeInsumo({ fila }: { fila: FilaDeLaLista }) {
  return (
    <Fila
      href={enlaceDe(fila)}
      apagada={!fila.activo}
      ficha={<Ficha icono={Package} tono={fila.activo ? 'naranja' : 'apagado'} />}
      titulo={fila.nombre}
      detalle={`${textoDeUnidad(fila.unidad_de_uso)} · en ${fila.recetas} recetas`}
      chips={<Origen fila={fila} />}
      derecha={costo(fila) ? <Monto valor={costo(fila)!} /> : undefined}
    />
  );
}

/** Los insumos: columnas en la computadora y tarjetas en el celular. */
export function TablaDeInsumos({
  filas,
  filtros,
}: {
  filas: FilaDeLaLista[];
  filtros: FiltrosDeInsumos;
}) {
  if (filas.length === 0) {
    const { titulo, texto } = vacioDeInsumos(filtros);
    return (
      <div className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-10 text-center md:mx-7">
        <p className="font-display text-base font-bold text-slate-900">{titulo}</p>
        <p className="mt-1 text-sm text-slate-500">{texto}</p>
      </div>
    );
  }
  return (
    <Tabla
      etiqueta="Insumos"
      filas={filas}
      clave={(f) => f.id}
      columnas={COLUMNAS}
      enlace={enlaceDe}
      apagada={(f) => !f.activo}
      tarjeta={(f) => <TarjetaDeInsumo fila={f} />}
    />
  );
}
