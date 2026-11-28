/** Lo que devuelve ganancia_por_producto. */
export type GananciaLeida = {
  producto_id: string | null;
  /** La categoría del producto o, en las surtidas, la de su forma de venta. */
  categoria_id: string | null;
  producto: string;
  unidades: number;
  ventas_centavos: number;
  costo_centavos: number;
  ganancia_centavos: number;
  sin_costo: number;
};

/** La ganancia como parte de lo vendido que tiene costo: ganancia / (ganancia + costo). */
export function porcentajeDe(ganancia: number, costo: number): number | null {
  const conCosto = ganancia + costo;
  return conCosto > 0 ? (ganancia * 100) / conCosto : null;
}
