import { porcentajeDe, type GananciaLeida } from './ganancia';
import {
  categoriasDelReporte,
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
      g.producto_id ?? SIN_VINCULAR,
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
  };
}

function costosPorCategoria(renglones: RenglonDeProducto[], ganancia: GananciaLeida[]) {
  const categoriaDe = new Map(
    renglones.map((r) => [r.producto_id ?? SIN_VINCULAR, r.categoria_id ?? SIN_VINCULAR]),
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
