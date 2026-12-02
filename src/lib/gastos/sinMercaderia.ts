import type { OpcionDeCategoria } from './consultas';

/**
 * La mercadería se carga en Compras (Santiago, 2026-11-30, pedido 199): los formularios de Gastos
 * no ofrecen Mercadería, salvo la que ya tiene lo cargado, que la conserva.
 */
export const categoriasSinMercaderia = <T extends Pick<OpcionDeCategoria, 'id' | 'es_mercaderia'>>(
  categorias: T[],
  conservar = '',
) => categorias.filter((categoria) => !categoria.es_mercaderia || categoria.id === conservar);
