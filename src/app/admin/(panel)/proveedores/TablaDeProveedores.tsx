import { MessageCircle, Truck } from 'lucide-react';
import { Ficha, Fila, Monto } from '@/components/bento/Filas';
import { Chip } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { formatearPesos } from '@/lib/plata';
import type { FiltrosDeProveedores } from '@/lib/proveedores/consultas';
import { vacioDeProveedores, type FilaConPagado } from '@/lib/proveedores/pantalla';
import { telefonoParaMostrar, urlDeWhatsApp } from '@/lib/proveedores/telefono';

const NADA = <span className="text-slate-300">—</span>;
const enlaceDe = (f: FilaConPagado) => `/admin/proveedores/${f.id}`;

/** Abre el chat de WhatsApp: va encima del enlace de la fila. */
function WhatsApp({ fila }: { fila: FilaConPagado }) {
  if (!fila.telefono) return NADA;
  return (
    <a
      href={urlDeWhatsApp(fila.telefono)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`WhatsApp a ${fila.nombre}`}
      className="relative z-10 inline-flex h-8 pointer-coarse:h-11 items-center gap-1.5 rounded-full bg-emerald-50 px-3 text-[12px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
    >
      <MessageCircle size={14} aria-hidden="true" /> WhatsApp
    </a>
  );
}

const PorPagar = ({ fila }: { fila: FilaConPagado }) =>
  fila.porPagarCentavos > 0 ? (
    <Chip tono="naranja">{formatearPesos(fila.porPagarCentavos)}</Chip>
  ) : (
    NADA
  );

const COLUMNAS: Columna<FilaConPagado>[] = [
  { titulo: 'Proveedor', ancho: 'minmax(0,1.3fr)', celda: (f) => f.nombre },
  { titulo: 'Qué le comprás', ancho: 'minmax(0,1.5fr)', celda: (f) => f.que_compra ?? NADA },
  {
    titulo: 'Teléfono',
    celda: (f) =>
      f.telefono ? <span className="tabular-nums">{telefonoParaMostrar(f.telefono)}</span> : NADA,
  },
  {
    titulo: 'Pagado este mes',
    celda: (f) => (
      <span className="font-semibold tabular-nums text-slate-900">
        {formatearPesos(f.pagadoCentavos)}
      </span>
    ),
  },
  { titulo: 'Por pagar', celda: (f) => <PorPagar fila={f} /> },
  { titulo: 'Contacto', celda: (f) => <WhatsApp fila={f} /> },
];

function TarjetaDeProveedor({ fila }: { fila: FilaConPagado }) {
  return (
    <Fila
      href={enlaceDe(fila)}
      apagada={!fila.activo}
      ficha={<Ficha icono={Truck} tono={fila.activo ? 'violeta' : 'apagado'} />}
      titulo={fila.nombre}
      detalle={fila.que_compra ?? 'Sin detalle de qué le comprás'}
      chips={
        fila.porPagarCentavos > 0 ? (
          <Chip tono="naranja">Le debés {formatearPesos(fila.porPagarCentavos)}</Chip>
        ) : undefined
      }
      derecha={<Monto valor={formatearPesos(fila.pagadoCentavos)} nota="Pagado este mes" />}
      acciones={fila.telefono ? <WhatsApp fila={fila} /> : undefined}
    />
  );
}

/** Los proveedores: columnas en la computadora y tarjetas en el celular. */
export function TablaDeProveedores({
  filas,
  filtros,
}: {
  filas: FilaConPagado[];
  filtros: FiltrosDeProveedores;
}) {
  if (filas.length === 0) {
    const { titulo, texto } = vacioDeProveedores(filtros);
    return (
      <div className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-10 text-center md:mx-7">
        <p className="font-display text-base font-bold text-slate-900">{titulo}</p>
        <p className="mt-1 text-sm text-slate-500">{texto}</p>
      </div>
    );
  }
  return (
    <Tabla
      etiqueta="Proveedores"
      filas={filas}
      clave={(f) => f.id}
      columnas={COLUMNAS}
      enlace={enlaceDe}
      apagada={(f) => !f.activo}
      tarjeta={(f) => <TarjetaDeProveedor fila={f} />}
    />
  );
}
