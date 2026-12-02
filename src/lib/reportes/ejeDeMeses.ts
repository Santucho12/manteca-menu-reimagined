const CON_TODOS = 4;
const SALTO = 3;

/** Las etiquetas del eje: con muchos meses, una cada tres terminando en el último (el que está en curso). */
export function etiquetasDelEje(meses: { etiqueta: string }[]): string[] | undefined {
  if (meses.length <= CON_TODOS) return undefined;
  return meses
    .filter((_, i) => (meses.length - 1 - i) % SALTO === 0)
    .slice(-CON_TODOS)
    .map((mes) => mes.etiqueta);
}
