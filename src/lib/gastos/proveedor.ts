type Categoria = { id: string; pide_proveedor: boolean };
type Inicial = { categoriaId: string; proveedorId: string };

/**
 * El proveedor se pide solo en las categorías que lo piden. Un gasto que ya tenía uno lo sigue
 * mostrando mientras no le cambien la categoría, para no perderlo al editar.
 */
export function muestraProveedor(
  categorias: Categoria[],
  categoriaId: string,
  inicial: Inicial,
): boolean {
  if (categorias.some((c) => c.id === categoriaId && c.pide_proveedor)) return true;
  return categoriaId !== '' && categoriaId === inicial.categoriaId && inicial.proveedorId !== '';
}

// El gasto a mano no sabe que insumo trajo: con lo que vino, el precio de cada insumo se actualiza.
const AVISO_DE_MERCADERIA =
  'Así cuenta en el resultado, pero no cambia el precio de ningún insumo. Para que lo cambie, cargala con lo que vino.';

/** El aviso de la Mercaderia, reconocida por su marca y no por el nombre; en otra categoria, nada. */
export function avisoDeMercaderia(
  categorias: { id: string; es_mercaderia: boolean }[],
  categoriaId: string,
): string | null {
  const elegida = categorias.find((c) => c.id === categoriaId);
  return elegida?.es_mercaderia ? AVISO_DE_MERCADERIA : null;
}
