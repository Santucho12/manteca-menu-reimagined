import type { Tono } from '@/components/bento/tonos';
import { formatearPesosEnteros } from '../plata';
import type { CategoriaDelPanel, ProductoDelPanel } from './panel';
import type { PrecioVigente } from './precios';

export type CifrasDelMenu = {
  categorias: number;
  categoriasVisibles: number;
  productos: number;
  /** Los que el cliente ve: visibles, con precio y en una categoría visible. */
  enLaCarta: number;
  ocultos: number;
  sinPrecio: number;
  /** Los que el cliente no ve, cada uno una sola vez: oculto y sin precio es uno (pedido 242). */
  fuera: number;
};

const enLaCarta = (c: CategoriaDelPanel, p: ProductoDelPanel) =>
  c.visible && p.visible && p.conPrecio;

/** Los números de arriba de Menú: cuánto hay y cuánto ve el cliente. */
export function cifrasDelMenu(menu: CategoriaDelPanel[]): CifrasDelMenu {
  const productos = menu.flatMap((c) => c.productos.map((p) => ({ c, p })));
  return {
    categorias: menu.length,
    categoriasVisibles: menu.filter((c) => c.visible).length,
    productos: productos.length,
    enLaCarta: productos.filter(({ c, p }) => enLaCarta(c, p)).length,
    ocultos: productos.filter(({ p }) => !p.visible).length,
    sinPrecio: productos.filter(({ p }) => !p.conPrecio).length,
    fuera: productos.filter(({ c, p }) => !enLaCarta(c, p)).length,
  };
}

/** Cómo está un producto: sin precio no se puede mostrar; oculto, el cliente no lo ve. */
export function estadoDelProducto(
  producto: ProductoDelPanel,
  categoriaVisible: boolean,
): { texto: string; tono: Tono } {
  if (!producto.conPrecio) return { texto: 'Sin precio', tono: 'mal' };
  if (!producto.visible) return { texto: 'Oculto', tono: 'apagado' };
  if (!categoriaVisible) return { texto: 'Categoría oculta', tono: 'apagado' };
  return { texto: 'En la carta', tono: 'bien' };
}

export type PrecioDeLaFila = { forma: string; monto: string; propio: boolean; texto: string };

/**
 * Los precios de un producto en la lista: cada forma con su monto, propio o de la categoría. El
 * propio lo dice con palabras, no solo con el tono (pedido 214).
 */
export function preciosDeLaFila(precios: PrecioVigente[]): PrecioDeLaFila[] {
  return precios.map((p) => {
    const monto = p.montoCentavos === null ? 'sin precio' : formatearPesosEnteros(p.montoCentavos);
    const propio = p.origen === 'propio';
    const texto = `${p.presentacion} ${monto}${propio ? ' · propio' : ''}`;
    return { forma: p.presentacion, monto, propio, texto };
  });
}
