import { montoParaEditar } from '../gastos/plata';
import { cuandoVence } from '../gastos/fijos';
import { tonoDeVencimiento } from '../gastos/tablero';
import { formatearPesos } from '../plata';
import type { FormaParaComprar } from './formas';
import { contenidoParaEditar } from '../materia-prima/esquemas';

type RenglonDelPedido = {
  insumo: string;
  comoSeCompra: string;
  cantidad: number;
  cantidadPedida?: number | null;
};

// Corregida la compra, `cantidad` es lo que llegó: al proveedor se le manda lo que se pidió.
const loPedido = (r: RenglonDelPedido) => r.cantidadPedida ?? r.cantidad;

/** El mensaje que se le manda al proveedor por WhatsApp. */
export function textoDelPedido(renglones: RenglonDelPedido[]): string {
  const lineas = renglones
    .filter((r) => loPedido(r) > 0)
    .map((r) => `- ${contenidoParaEditar(loPedido(r))} × ${r.insumo} (${r.comoSeCompra})`);
  return ['Hola, te hago un pedido para Manteca:', ...lineas, 'Gracias.'].join('\n');
}

/** El chat del proveedor con el pedido escrito; sin telefono, no hay enlace. */
export function enlaceDelPedido(telefono: string | null, texto: string): string | null {
  return telefono ? `https://wa.me/${telefono}?text=${encodeURIComponent(texto)}` : null;
}

/** El total que se va a guardar, para mostrarlo mientras se carga: lo calcula igual la base. */
export function totalDeLaCompra(
  renglones: { cantidad: number; precioCentavos: number }[],
  otrosCentavos: number,
): number {
  const subtotales = renglones.map((r) => Math.round(r.cantidad * r.precioCentavos));
  return subtotales.reduce((suma, subtotal) => suma + subtotal, otrosCentavos);
}

/** Lo que se le compra a este proveedor, unido desde Proveedores (pedido 114). */
export function formasDelProveedor(formas: FormaParaComprar[], proveedorId: string) {
  if (proveedorId === '') return [];
  return formas.filter((f) => f.proveedorId === proveedorId);
}

function precioDeReferencia(forma: FormaParaComprar): string {
  if (forma.ultimoPrecioCentavos !== null) {
    return `última ${formatearPesos(forma.ultimoPrecioCentavos)}`;
  }
  return forma.referenciaCentavos === null
    ? 'sin precio'
    : `referencia ${formatearPesos(forma.referenciaCentavos)}`;
}

export function opcionesDeFormas(formas: FormaParaComprar[]) {
  return [
    { valor: '', texto: 'Elegí qué' },
    ...formas.map((f) => ({
      valor: f.id,
      texto: `${f.insumo} · ${f.comoSeCompra} · ${precioDeReferencia(f)}`,
    })),
  ];
}

/** El precio que se propone al cargar: el ultimo pagado o, si no hay, la referencia. */
export function precioPropuesto(forma: FormaParaComprar): string {
  const centavos = forma.ultimoPrecioCentavos ?? forma.referenciaCentavos;
  return centavos === null ? '' : montoParaEditar(centavos);
}

type Pedido = {
  id: string;
  proveedorId: string;
  renglonesDeLaCompra: { formaId: string; cantidadPedida: number | null }[];
};

// La misma forma puede venderla mas de un proveedor, cada uno a su precio: va el del pedido.
function renglonesDelPedido(pedido: Pedido, formas: FormaParaComprar[]) {
  const suyas = formasDelProveedor(formas, pedido.proveedorId);
  return pedido.renglonesDeLaCompra.map((r) => {
    const forma = suyas.find((f) => f.id === r.formaId);
    return {
      formaId: r.formaId,
      cantidad: r.cantidadPedida === null ? '' : contenidoParaEditar(r.cantidadPedida),
      precio: forma ? precioPropuesto(forma) : '',
    };
  });
}

/** El proveedor y la fecha que trae desde Cargar gasto (pedido 118). */
export type Traidos = { proveedorId?: string; fecha?: string };

/** El formulario de una compra: vacio, con lo que trae de Cargar gasto o con lo pedido para recibirlo. */
export function inicialDeLaCompra(
  hoy: string,
  pedido: Pedido | null,
  formas: FormaParaComprar[],
  traidos: Traidos = {},
) {
  const fecha = traidos.fecha || hoy;
  return {
    compraId: pedido?.id ?? '',
    proveedorId: pedido?.proveedorId ?? traidos.proveedorId ?? '',
    fecha,
    renglones: pedido ? renglonesDelPedido(pedido, formas) : [],
    otrosCargos: '',
    factura: '',
    pago: 'pagada' as const,
    medio: 'transferencia' as const,
    fechaDePago: fecha,
    vencimiento: '',
  };
}

/** Al elegir un articulo, su precio; vacio si no se conoce: el que habia era de otro (pedido 241). */
export function precioAlElegir(formas: FormaParaComprar[], formaId: string): string {
  const forma = formas.find((f) => f.id === formaId);
  return forma ? precioPropuesto(forma) : '';
}

type FilaConPago = { anulado: boolean; pagada: boolean; vencimiento: string | null };
type FilaDeLaLista = FilaConPago & { faltan: unknown[] };

/** El pago de una compra en la lista (pedido 199), con las palabras y los colores de Próximos pagos. */
export function estadoDelPago(fila: FilaConPago, hoy: string) {
  if (fila.anulado) return { texto: 'Anulada', tono: 'apagado' as const };
  if (fila.pagada || !fila.vencimiento) return { texto: 'Pagada', tono: 'bien' as const };
  return {
    texto: cuandoVence(fila.vencimiento, hoy),
    tono: tonoDeVencimiento(fila.vencimiento, hoy),
  };
}

/** En la lista, como en la ficha: si falta pagar algo, no dice que está pagada (pedido 237). */
export function estadoEnLaLista(fila: FilaDeLaLista, hoy: string) {
  if (fila.anulado || fila.faltan.length === 0) return estadoDelPago(fila, hoy);
  return { texto: 'Pagada en parte', tono: 'naranja' as const };
}
