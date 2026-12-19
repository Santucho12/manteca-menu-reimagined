/** Cada compra tiene su ficha en Compras (pedido 199; desde el 118 se la veía en Gastos). */
export const enlaceDeLaCompra = (id: string) => `/admin/compras/${id}`;

/** Desde la ficha de su gasto se edita lo que vino, y al guardar se vuelve a ella (pedido 232). */
export const enlaceParaEditarDesdeElGasto = (id: string) =>
  `${enlaceDeLaCompra(id)}/editar?desde=gasto`;
