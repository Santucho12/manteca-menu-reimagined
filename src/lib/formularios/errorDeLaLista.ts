type ConMensaje = { message?: string; root?: { message?: string } };

/**
 * El error de una lista entera del formulario («Agregá al menos un insumo»). React Hook Form lo
 * deja en `root` cuando la lista se maneja con useFieldArray, y si no, en la lista misma.
 */
export function errorDeLaLista(error: unknown): string | null {
  const lista = error as ConMensaje | undefined;
  return lista?.root?.message ?? lista?.message ?? null;
}
