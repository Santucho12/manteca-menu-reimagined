import type { Punto } from './agrupar';

export type VentaDelDia = { dia: string; ventas: number; monto_centavos: number };
export type RenglonDeProducto = {
  producto_id: string | null;
  producto: string;
  categoria_id: string | null;
  categoria: string | null;
  presentacion: string;
  cantidad: number;
  monto_centavos: number;
};
export type VentaDeCategoria = {
  categoria_id: string | null;
  categoria: string;
  ventas: number;
  monto_centavos: number;
};
export type TotalesDeVentas = {
  montoCentavos: number;
  ventas: number;
  ticketCentavos: number | null;
};
type Detalle = { nombre: string; cantidad: number; montoCentavos: number };
export type ProductoDelReporte = {
  clave: string;
  nombre: string;
  montoCentavos: number;
  presentaciones: Detalle[];
};
export type CategoriaDelReporte = {
  clave: string;
  nombre: string;
  ventas: number;
  montoCentavos: number;
};

export const SIN_VINCULAR = 'sin-vincular';

/** «1 venta», «3 ventas». */
export const cuantas = (numero: number, singular: string, plural: string) =>
  `${numero} ${numero === 1 ? singular : plural}`;

export const ticketPromedio = (montoCentavos: number, ventas: number) =>
  ventas === 0 ? null : Math.round(montoCentavos / ventas);

export function totalesDeVentas(dias: VentaDelDia[]): TotalesDeVentas {
  const montoCentavos = dias.reduce((suma, d) => suma + d.monto_centavos, 0);
  const ventas = dias.reduce((suma, d) => suma + d.ventas, 0);
  return { montoCentavos, ventas, ticketCentavos: ticketPromedio(montoCentavos, ventas) };
}

export const puntosDeVentas = (dias: VentaDelDia[]): Punto[] =>
  dias.map((d) => ({ clave: d.dia, montoCentavos: d.monto_centavos, cantidad: d.ventas }));

const porMonto = <T extends { montoCentavos: number }>(a: T, b: T) =>
  b.montoCentavos - a.montoCentavos;
const alFinal = (p: ProductoDelReporte) => Number(p.clave === SIN_VINCULAR);

const PREFIJO_DE_SURTIDAS = 'surtidas-';

/**
 * La fila de un renglón: su producto; las facturas surtidas, que no tienen producto, una fila por
 * categoría; y lo que no tiene ni una cosa ni la otra (viejo de Fudo), «Sin vincular».
 */
export const claveDeProducto = (productoId: string | null, categoriaId: string | null) =>
  productoId ?? (categoriaId ? `${PREFIJO_DE_SURTIDAS}${categoriaId}` : SIN_VINCULAR);

/** Si la fila es un producto de la carta, y no las surtidas de una categoría ni lo sin vincular. */
export const esProducto = (clave: string) =>
  clave !== SIN_VINCULAR && !clave.startsWith(PREFIJO_DE_SURTIDAS);

function detalleDe(r: RenglonDeProducto, clave: string): Detalle {
  // Lo no vinculado no tiene presentacion: el detalle es el nombre que trajo Fudo.
  const nombre = clave === SIN_VINCULAR ? r.producto : r.presentacion;
  return { nombre, cantidad: r.cantidad, montoCentavos: r.monto_centavos };
}

function sumarRenglon(productos: Map<string, ProductoDelReporte>, r: RenglonDeProducto) {
  const clave = claveDeProducto(r.producto_id, r.categoria_id);
  const nombre = clave === SIN_VINCULAR ? 'Sin vincular' : r.producto;
  const previo = productos.get(clave) ?? { clave, nombre, montoCentavos: 0, presentaciones: [] };
  productos.set(clave, {
    ...previo,
    montoCentavos: previo.montoCentavos + r.monto_centavos,
    presentaciones: [...previo.presentaciones, detalleDe(r, clave)],
  });
}

/**
 * Una fila por producto con su monto. Lo no vinculado va junto en "Sin vincular" y siempre al
 * final, aunque sume mas: es lo que falta vincular, no un producto.
 */
export function productosDelReporte(renglones: RenglonDeProducto[]): ProductoDelReporte[] {
  const productos = new Map<string, ProductoDelReporte>();
  for (const r of renglones) sumarRenglon(productos, r);
  return [...productos.values()]
    .map((p) =>
      p.clave === SIN_VINCULAR ? p : { ...p, presentaciones: p.presentaciones.sort(porMonto) },
    )
    .sort((a, b) => alFinal(a) - alFinal(b) || porMonto(a, b));
}

export const categoriasDelReporte = (filas: VentaDeCategoria[]): CategoriaDelReporte[] =>
  filas.map((f) => ({
    clave: f.categoria_id ?? SIN_VINCULAR,
    nombre: f.categoria,
    ventas: f.ventas,
    montoCentavos: f.monto_centavos,
  }));

/** Lo que devuelve reporte_ventas_por_tipo: sin tipo son las ventas viejas de Fudo. */
export type VentaDeTipo = {
  canal_id: string | null;
  tipo: string;
  ventas: number;
  monto_centavos: number;
};
export type TipoDelReporte = CategoriaDelReporte;

const SIN_TIPO = 'sin-tipo';

/** La nota de Por tipo de venta, en Cobros. Desde el pedido 102 no hay carga a mano. */
export const NOTA_DE_TIPOS =
  'El tipo que se eligió al cobrar cada venta: Local, Pedidos Ya o los que tengas en Ventas, Tipos de venta.';

export const tiposDelReporte = (filas: VentaDeTipo[]): TipoDelReporte[] =>
  filas.map((f) => ({
    clave: f.canal_id ?? SIN_TIPO,
    nombre: f.tipo,
    ventas: f.ventas,
    montoCentavos: f.monto_centavos,
  }));

/** Cuánto es del total, en por ciento redondeado; sin total, no hay parte. */
export const parteDelTotal = (montoCentavos: number, totalCentavos: number): number | null =>
  totalCentavos === 0 ? null : Math.round((montoCentavos * 100) / totalCentavos);
