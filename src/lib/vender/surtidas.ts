import type { CategoriaParaVender, ProductoParaVender } from './catalogo';

/**
 * Surtidas: las formas con unidades y precio para todos de la categoría (Docena, Media, Unidad),
 * para cobrar la cantidad sin elegir cuáles (pedido 102). Desde el pedido 226 no se arman después.
 */
export function surtidasDe(categoria: CategoriaParaVender): ProductoParaVender | null {
  const id = `surtidas:${categoria.id}`;
  const formas = new Map<string, ProductoParaVender['formas'][number]>();
  for (const f of categoria.productos.flatMap((p) => p.formas)) {
    if (!esSurtible(f) || formas.has(f.presentacionId)) continue;
    formas.set(f.presentacionId, {
      ...f,
      productoId: id,
      nombre: `${categoria.nombre} surtidas`,
      surtida: true,
    });
  }
  return formas.size ? { id, nombre: categoria.nombre, formas: [...formas.values()] } : null;
}

type Forma = ProductoParaVender['formas'][number];

/** Lo que entra en la tarjeta surtida: precio para todos y por unidades, no por peso. */
export const esSurtible = (f: Forma) => Boolean(f.compartido && f.unidades && !f.gramosDeLaForma);

/**
 * La categoría con su tarjeta surtida primero y, de cada producto, solo lo que no cubre: las
 * facturas una por una no se eligen en el mostrador (Santiago, 2026-12-17, pedido 226).
 */
export function conSurtidas(categoria: CategoriaParaVender): CategoriaParaVender {
  const surtidas = surtidasDe(categoria);
  if (!surtidas) return categoria;
  const resto = categoria.productos
    .map((p) => ({ ...p, formas: p.formas.filter((f) => !esSurtible(f)) }))
    .filter((p) => p.formas.length > 0);
  return { ...categoria, productos: [surtidas, ...resto] };
}
