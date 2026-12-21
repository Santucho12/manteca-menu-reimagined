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

type DelPago = { deCompra: boolean; creditoUsadoCentavos: number };

/** Cambiarlo pasaría la compra o el saldo a otro proveedor (pedido 241): la base tampoco lo deja. */
export function porQueNoCambiaElProveedor({ deCompra, creditoUsadoCentavos }: DelPago) {
  if (deCompra) return 'Es el de la compra: si no era ese, anulala y cargala de nuevo.';
  if (creditoUsadoCentavos > 0)
    return 'Se pagó con su saldo a favor: si no era ese, anulá el pago.';
  return undefined;
}
