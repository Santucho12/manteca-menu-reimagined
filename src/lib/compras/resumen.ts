// Lo por pagar de una compra dice a quién y qué (Santiago, 2026-11-30, pedido 205): sin factura,
// decía solo «Compra».

export type ResumenDeCompra = { proveedor: string; factura: string | null; insumos: string[] };

/** «Harina», «Harina y Azúcar» o «Harina, Azúcar y 2 más»: entra en una línea. */
export function textoDeProductos(insumos: string[]): string {
  const unicos = [...new Set(insumos)];
  if (unicos.length <= 2) return unicos.join(' y ');
  return `${unicos.slice(0, 2).join(', ')} y ${unicos.length - 2} más`;
}

const productosDe = (compra: ResumenDeCompra) =>
  [compra.factura ? `Factura ${compra.factura}` : null, textoDeProductos(compra.insumos)]
    .filter(Boolean)
    .join(' · ');

/** «Compra a» y el proveedor, y debajo la factura y los artículos; lo demás queda como estaba. */
export function conSuCompra<T extends { compra_id?: string | null; descripcion: string | null }>(
  pendientes: T[],
  compras: Map<string, ResumenDeCompra>,
): (T & { productos?: string | null })[] {
  return pendientes.map((pendiente) => {
    const compra = pendiente.compra_id ? compras.get(pendiente.compra_id) : undefined;
    if (!compra) return pendiente;
    const productos = productosDe(compra) || null;
    return { ...pendiente, descripcion: `Compra a ${compra.proveedor}`, productos };
  });
}
