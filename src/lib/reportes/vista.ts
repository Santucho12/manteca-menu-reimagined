// Productos arranca por categoría; por producto se elige (Santiago, 2026-11-28, pedido 157).

/** Si la vista es por categoría: lo es salvo que la dirección diga vista=productos. */
export const enCategorias = (vista: string | undefined) => vista !== 'productos';

/** Lo que la dirección de Productos conserva al cambiar de página o de período: la vista. */
export const extraDeLaVista = (categorias: boolean): Record<string, string> =>
  categorias ? {} : { vista: 'productos' };

/** Las dos mitades de la vista, entre las cifras y el gráfico: Por categoría a la izquierda. */
export const opcionesDeLaVista = (categorias: boolean) =>
  [true, false].map((deCategorias) => ({
    texto: deCategorias ? 'Por categoría' : 'Por producto',
    activa: categorias === deCategorias,
    extra: extraDeLaVista(deCategorias),
  }));
