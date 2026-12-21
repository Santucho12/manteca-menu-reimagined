import { cantidadParaMostrar } from '../ventas/renglones';
import { formatearPesos } from '../plata';
import { porcentajeDe, type GananciaLeida } from './ganancia';
import {
  categoriasDelReporte,
  claveDeProducto,
  productosDelReporte,
  SIN_VINCULAR,
  type ProductoDelReporte,
  type RenglonDeProducto,
  type VentaDeCategoria,
} from './ventas';

type ConGanancia = {
  ventasCentavos: number;
  costoCentavos: number;
  gananciaCentavos: number;
  porcentaje: number | null;
  sinCosto: number;
};
export type ProductoConGanancia = Omit<ProductoDelReporte, 'montoCentavos'> & ConGanancia;
export type CategoriaConGanancia = { clave: string; nombre: string; ventas: number } & ConGanancia;

type Costo = { costo: number; ganancia: number; sinCosto: number };
const SIN_COSTO: Costo = { costo: 0, ganancia: 0, sinCosto: 0 };

const costosPorProducto = (ganancia: GananciaLeida[]) =>
  new Map(
    ganancia.map((g) => [
      claveDeProducto(g.producto_id, g.categoria_id),
      { costo: g.costo_centavos, ganancia: g.ganancia_centavos, sinCosto: g.sin_costo },
    ]),
  );

const conGanancia = (ventasCentavos: number, c: Costo): ConGanancia => ({
  ventasCentavos,
  costoCentavos: c.costo,
  gananciaCentavos: c.ganancia,
  porcentaje: porcentajeDe(c.ganancia, c.costo),
  sinCosto: c.sinCosto,
});

/**
 * Ventas y ganancia de cada producto en una sola fila: las ventas con lo vendido de cada forma
 * (Ventas por producto) y el costo con lo que deja (Ganancia por producto).
 */
export function productosConGanancia(
  renglones: RenglonDeProducto[],
  ganancia: GananciaLeida[],
): ProductoConGanancia[] {
  const costos = costosPorProducto(ganancia);
  return productosDelReporte(renglones).map(({ montoCentavos, ...p }) => ({
    ...p,
    ...conGanancia(montoCentavos, costos.get(p.clave) ?? SIN_COSTO),
  }));
}

/** Las cifras de arriba de Productos: ventas, costo, ganancia y los renglones sin costo. */
export function totalesDeProductos(productos: ProductoConGanancia[]) {
  const sumar = (de: (p: ProductoConGanancia) => number) =>
    productos.reduce((s, p) => s + de(p), 0);
  return {
    ventasCentavos: sumar((p) => p.ventasCentavos),
    costoCentavos: sumar((p) => p.costoCentavos),
    gananciaCentavos: sumar((p) => p.gananciaCentavos),
    sinCosto: sumar((p) => p.sinCosto),
    productosSinCosto: productos.filter((p) => p.sinCosto > 0).length,
  };
}

type TotalesConCosto = Omit<ReturnType<typeof totalesDeProductos>, 'productosSinCosto'>;

/**
 * La nota de la cifra de Ganancia: lo vendido sin costo está en Ventas pero no en la ganancia, así
 * que «ventas menos costo» solo vale si todo tiene costo.
 */
export function notaDeLaGanancia(t: TotalesConCosto): string {
  if (t.sinCosto === 0) return 'Ventas menos el costo de los productos, falta restarle los gastos';
  const conCosto = t.gananciaCentavos + t.costoCentavos;
  if (conCosto === 0) return 'Nada de lo vendido tiene costo cargado';
  return `De los ${formatearPesos(conCosto)} vendidos con costo; el resto no tiene`;
}

/**
 * Las tarjetas de arriba de Productos: el costo es el de los productos vendidos; la nota de la
 * ganancia dice que falta restarle los gastos, que están en Balance (Santiago, pedido 155).
 */
export const ETIQUETAS_DE_PRODUCTOS = {
  costo: 'Costo de los productos',
  ganancia: 'Ganancia',
} as const;

/** Lo vendido que no tiene el detalle de sus productos: lo que le falta a la tabla para Ventas. */
export function ventasSinDetalle(ventasCentavos: number, deProductosCentavos: number) {
  const falta = ventasCentavos - deProductosCentavos;
  return falta > 0 ? falta : null;
}

export const avisoSinDetalle = (centavos: number) =>
  `${formatearPesos(centavos)} vendidos no tienen el detalle de sus productos (como las ventas viejas, cargadas sin productos): no están en esta tabla.`;

function costosPorCategoria(renglones: RenglonDeProducto[], ganancia: GananciaLeida[]) {
  const categoriaDe = new Map(
    renglones.map((r) => [
      claveDeProducto(r.producto_id, r.categoria_id),
      r.categoria_id ?? SIN_VINCULAR,
    ]),
  );
  const categorias = new Map<string, Costo>();
  for (const [producto, c] of costosPorProducto(ganancia)) {
    const clave = categoriaDe.get(producto) ?? SIN_VINCULAR;
    const previo = categorias.get(clave) ?? SIN_COSTO;
    categorias.set(clave, {
      costo: previo.costo + c.costo,
      ganancia: previo.ganancia + c.ganancia,
      sinCosto: previo.sinCosto + c.sinCosto,
    });
  }
  return categorias;
}

/** Cada categoría con las ventas que la incluyen y el costo y la ganancia de sus productos. */
export function categoriasConGanancia(
  renglones: RenglonDeProducto[],
  ganancia: GananciaLeida[],
  categorias: VentaDeCategoria[],
): CategoriaConGanancia[] {
  const costos = costosPorCategoria(renglones, ganancia);
  return categoriasDelReporte(categorias).map((c) => ({
    clave: c.clave,
    nombre: c.nombre,
    ventas: c.ventas,
    ...conGanancia(c.montoCentavos, costos.get(c.clave) ?? SIN_COSTO),
  }));
}

type Forma = { nombre: string; cantidad: number; montoCentavos: number };

/** Cada forma vendida de un producto, para su pastilla: «62 × Docena», con el monto aparte. */
export const formasDelProducto = (presentaciones: Forma[]) =>
  presentaciones.map((p) => ({
    texto: `${cantidadParaMostrar(p.cantidad)} × ${p.nombre || 'Sin presentación'}`,
    monto: formatearPesos(p.montoCentavos),
  }));

/** El ancho de una barrita de porcentaje (Deja, Representa): de 0 a 100, aunque sea negativo. */
export const anchoDeBarra = (porcentaje: number) => Math.min(100, Math.max(0, porcentaje));

/**
 * El ancho de la barrita del recargo: contra el más alto de la lista, porque casi todos pasan de
 * 100 % y saldría siempre llena (pedido 243). Con pérdida, vacía.
 */
export const barraDelRecargo = (porcentaje: number, masAlto: number) =>
  anchoDeBarra((porcentaje * 100) / Math.max(100, masAlto));

/** El recargo más alto de una lista, para medir las barras contra él. */
export const recargoMasAlto = (filas: { porcentaje: number | null }[]) =>
  Math.max(0, ...filas.map((f) => f.porcentaje ?? 0));
