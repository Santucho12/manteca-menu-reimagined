/** Cuánto es una forma de venta según el Menú: unidades (Docena = 12) o gramos (Por cuarto = 250). */
export type MedidaDelMenu = { unidades: number | null; gramos: number | null };

const numero = (valor: number) => valor.toLocaleString('es-AR');

/** La medida en corto, como se lee en Costos: «12 unidades», «1 unidad», «250 g». */
export function textoDeLaMedida({ unidades, gramos }: MedidaDelMenu): string | null {
  if (unidades !== null) return `${numero(unidades)} ${unidades === 1 ? 'unidad' : 'unidades'}`;
  return gramos === null ? null : `${numero(gramos)} g`;
}

/**
 * La receta del producto rinde en gramos si su categoría se vende solo por peso. Con alguna
 * forma por unidad rinde en unidades, y la forma por peso pide su receta propia: es la misma
 * regla que usa el costo en la base.
 */
export function rindeEnGramos(formas: MedidaDelMenu[]): boolean {
  return formas.some((f) => f.gramos !== null) && formas.every((f) => f.unidades === null);
}

export function ayudaDelRinde(enGramos: boolean): string {
  return enGramos
    ? 'Cuántos gramos salen de esta receta: lo que se vende por peso usa el costo de un gramo.'
    : 'Cuántas unidades salen de esta receta.';
}
