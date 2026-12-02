/**
 * Las columnas de la grilla de una fila en el celular: la ficha, el texto y, si los hay, el monto y
 * la flecha. Sin las que faltan, para que no quede espacio de más a la derecha (pedido 206).
 */
export function columnasDeLaFila({ derecha, flecha }: { derecha: boolean; flecha: boolean }) {
  return ['auto', 'minmax(0,1fr)', derecha && 'auto', flecha && 'auto'].filter(Boolean).join(' ');
}
