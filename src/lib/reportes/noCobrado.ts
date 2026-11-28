import { fechaParaMostrar } from '../gastos/pantalla';
import { formatearPesos } from '../plata';
import { horaDeVenta } from '../ventas/pantalla';

/** Lo que devuelve reporte_lo_que_no_se_cobro: una fila por venta. */
export type NoCobradoLeido = {
  venta_id: string;
  fecha: string;
  cerrada_en: string | null;
  persona: string | null;
  total_centavos: number;
  descuento_centavos: number;
  motivo_descuento: string | null;
  bajado_centavos: number;
  motivo_precio: string | null;
  anulada: boolean;
  anulada_por: string | null;
  motivo_anulacion: string | null;
  editada: boolean;
  editada_por: string | null;
  motivo_edicion: string | null;
};

const anulado = (f: NoCobradoLeido) => (f.anulada ? f.total_centavos : 0);
const contar = (filas: NoCobradoLeido[], si: (f: NoCobradoLeido) => boolean) =>
  filas.filter(si).length;
const sumar = (filas: NoCobradoLeido[], de: (f: NoCobradoLeido) => number) =>
  filas.reduce((s, f) => s + de(f), 0);

/** Lo descontado, lo bajado a mano y lo anulado del período, con cuántas de cada una. */
export function totalesNoCobrados(filas: NoCobradoLeido[]) {
  const descuentoCentavos = sumar(filas, (f) => f.descuento_centavos);
  const bajadoCentavos = sumar(filas, (f) => f.bajado_centavos);
  const anuladoCentavos = sumar(filas, anulado);
  return {
    descuentoCentavos,
    descuentos: contar(filas, (f) => f.descuento_centavos > 0),
    bajadoCentavos,
    bajados: contar(filas, (f) => f.bajado_centavos > 0),
    anuladoCentavos,
    anuladas: contar(filas, (f) => f.anulada),
    editadas: contar(filas, (f) => f.editada),
    totalCentavos: descuentoCentavos + bajadoCentavos + anuladoCentavos,
  };
}

const claveDe = (motivo: string | null) => (motivo ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

type Motivo = { clave: string; motivo: string; ventas: number; montoCentavos: number };

/** Los descuentos por motivo: el mismo texto, sin importar mayúsculas ni espacios, va junto. */
export function descuentosPorMotivo(filas: NoCobradoLeido[]): Motivo[] {
  const motivos = new Map<string, Motivo>();
  for (const f of filas.filter((f) => f.descuento_centavos > 0)) {
    const clave = claveDe(f.motivo_descuento);
    const previo = motivos.get(clave) ?? {
      clave,
      motivo: clave ? f.motivo_descuento!.trim() : 'Sin motivo',
      ventas: 0,
      montoCentavos: 0,
    };
    motivos.set(clave, {
      ...previo,
      ventas: previo.ventas + 1,
      montoCentavos: previo.montoCentavos + f.descuento_centavos,
    });
  }
  return [...motivos.values()].sort((a, b) => b.montoCentavos - a.montoCentavos);
}

const conMotivo = (texto: string, motivo: string | null) =>
  motivo ? `${texto}: ${motivo}` : texto;

function detalleDe(f: NoCobradoLeido): string[] {
  const detalle: string[] = [];
  if (f.descuento_centavos > 0)
    detalle.push(
      conMotivo(`Descuento de ${formatearPesos(f.descuento_centavos)}`, f.motivo_descuento),
    );
  if (f.bajado_centavos > 0)
    detalle.push(conMotivo(`Precio bajado ${formatearPesos(f.bajado_centavos)}`, f.motivo_precio));
  if (f.anulada)
    detalle.push(conMotivo(`Anulada por ${f.anulada_por ?? 'alguien'}`, f.motivo_anulacion));
  if (f.editada)
    detalle.push(conMotivo(`Editada por ${f.editada_por ?? 'alguien'}`, f.motivo_edicion));
  return detalle;
}

/** Cada venta con qué se dejó de cobrar, quién y por qué. */
export const lineasNoCobradas = (filas: NoCobradoLeido[]) =>
  filas.map((f) => ({
    clave: f.venta_id,
    fecha: fechaParaMostrar(f.fecha),
    hora: horaDeVenta(f.fecha, f.cerrada_en),
    persona: f.persona ?? 'Sin persona',
    detalle: detalleDe(f),
    montoCentavos: f.descuento_centavos + f.bajado_centavos + anulado(f),
  }));
