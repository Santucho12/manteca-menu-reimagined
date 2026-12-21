import type { TipoParaVender } from '../vender/consultas';
import type { RenglonDelTicket } from '../vender/ticket';

/** Lo que devuelve ventas_para_editar: cada renglón como quedó guardado, sin el costo. */
export type RenglonParaEditar = {
  renglon_id: string;
  producto_id: string | null;
  presentacion_id: string;
  categoria_id: string;
  descripcion: string;
  cantidad: number;
  /** Lo que se pesó, si va por peso. */
  gramos: number | null;
  /** El precio con que se cobró; con un precio a mano, el que valía sin él. */
  precio_centavos: number;
  especial_centavos: number | null;
  subtotal_centavos: number;
  surtida: boolean;
  compartido: boolean;
  unidades: number | null;
  gramos_de_la_forma: number | null;
};

const SEPARADOR = ' · ';

// "Palitos · Por cuarto (300 g)" es el producto y la forma; los gramos van aparte.
function nombreYForma({ descripcion, gramos }: RenglonParaEditar) {
  const texto = gramos ? descripcion.replace(/ \(\d+ g\)$/, '') : descripcion;
  const corte = texto.lastIndexOf(SEPARADOR);
  if (corte < 0) return { nombre: texto, presentacion: '' };
  return { nombre: texto.slice(0, corte), presentacion: texto.slice(corte + SEPARADOR.length) };
}

const loCobrado = (r: RenglonParaEditar) => ({
  cantidad: r.gramos ? 1 : r.cantidad,
  ...(r.gramos ? { gramos: r.gramos } : {}),
  ...(r.especial_centavos ? { precioEspecial: r.especial_centavos } : {}),
});

/** La cuenta de una venta guardada para corregirla: lo que tenía, no el menú de hoy (pedido 239). */
export function ticketDeLaVenta(renglones: RenglonParaEditar[]): RenglonDelTicket[] {
  return renglones.map((r) => ({
    ...nombreYForma(r),
    productoId: r.producto_id ?? `surtidas:${r.categoria_id}`,
    presentacionId: r.presentacion_id,
    categoriaId: r.categoria_id,
    precioCentavos: r.precio_centavos,
    unidades: r.unidades,
    gramosDeLaForma: r.gramos_de_la_forma,
    compartido: r.compartido,
    ...(r.surtida ? { surtida: true } : {}),
    ...loCobrado(r),
    guardado: {
      id: r.renglon_id,
      ...loCobrado(r),
      subtotalCentavos: r.subtotal_centavos,
      deLaCategoria: renglones.filter((x) => x.categoria_id === r.categoria_id).length,
    },
  }));
}

/** Los tipos para elegir al corregir una venta: los activos y, si ya no lo está, el que tenía. */
export function tiposParaEditar(
  tipos: TipoParaVender[],
  elDeLaVenta: { id: string; nombre: string } | null,
): TipoParaVender[] {
  if (!elDeLaVenta || tipos.some((t) => t.id === elDeLaVenta.id)) return tipos;
  const nombre = `${elDeLaVenta.nombre} (desactivado)`;
  return [...tipos, { id: elDeLaVenta.id, nombre, deSistema: false, seControla: false }];
}
