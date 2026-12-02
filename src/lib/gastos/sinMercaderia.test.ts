import { describe, expect, it } from 'vitest';
import { categoriasSinMercaderia } from './sinMercaderia';

// Compras vuelve a ser una sección (Santiago, 2026-11-30, pedido 199): la mercadería se carga en
// Compras, no en Gastos.
const CATEGORIAS = [
  { id: 'luz', es_mercaderia: false },
  { id: 'merca', es_mercaderia: true },
];

describe('categoriasSinMercaderia', () => {
  it('los formularios de Gastos no ofrecen Mercadería', () => {
    expect(categoriasSinMercaderia(CATEGORIAS).map((c) => c.id)).toEqual(['luz']);
  });

  it('lo que ya es de Mercadería la conserva', () => {
    expect(categoriasSinMercaderia(CATEGORIAS, 'merca').map((c) => c.id)).toEqual(['luz', 'merca']);
  });
});
