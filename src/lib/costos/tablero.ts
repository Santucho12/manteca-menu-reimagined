import type { ProductoConCosto } from './consultas';

export type CifrasDeCostos = {
  productos: number;
  /** Productos con alguna presentación debajo del margen mínimo. */
  debajo: number;
  /** Productos con alguna presentación sin costo (sin receta, sin unidades, sin precio de insumo). */
  sinCosto: number;
  /** Lo que deja en promedio cada presentación con número; nulo si no hay ninguna. */
  promedio: number | null;
};

/** Los números de arriba de Costos, de la lista que se ve. */
export function cifrasDeCostos(filas: ProductoConCosto[]): CifrasDeCostos {
  const porcentajes = filas
    .flatMap((f) => f.presentaciones.map((p) => p.porcentaje))
    .filter((p): p is number => p !== null);
  return {
    productos: filas.length,
    debajo: filas.filter((f) => f.presentaciones.some((p) => p.debajo)).length,
    sinCosto: filas.filter((f) => f.presentaciones.some((p) => p.costo === null)).length,
    promedio:
      porcentajes.length === 0 ? null : porcentajes.reduce((a, b) => a + b, 0) / porcentajes.length,
  };
}
