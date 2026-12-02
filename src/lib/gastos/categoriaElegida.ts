import type { OpcionDeCategoria } from './consultas';
import type { FiltrosDeGastos } from './pantalla';

/**
 * Lo que muestra el filtro de categoría. Los avisos de Inicio llegan con «tipo=mercaderia», que
 * ya no tiene filtro propio (pedido 186): se ve como su categoría.
 */
export function categoriaElegida(
  filtros: Pick<FiltrosDeGastos, 'categoriaId' | 'tipo'>,
  categorias: Pick<OpcionDeCategoria, 'id' | 'es_mercaderia'>[],
): string {
  if (filtros.categoriaId) return filtros.categoriaId;
  if (filtros.tipo !== 'mercaderia') return '';
  return categorias.find((categoria) => categoria.es_mercaderia)?.id ?? '';
}
