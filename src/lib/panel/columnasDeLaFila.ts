/**
 * Las columnas de la grilla de una fila en el celular: la ficha, el texto y, si la hay, la flecha.
 * Sin la flecha, no queda espacio de más a la derecha (pedido 206). El monto va debajo del texto,
 * no en una columna propia: le dejaba al nombre 100 px y tapaba sus etiquetas (pedido 218).
 */
export function columnasDeLaFila({ flecha }: { flecha: boolean }) {
  return ['auto', 'minmax(0,1fr)', flecha && 'auto'].filter(Boolean).join(' ');
}
