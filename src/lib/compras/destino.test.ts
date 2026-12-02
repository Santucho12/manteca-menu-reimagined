import { describe, expect, it } from 'vitest';
import { enlaceDeLaCompra } from './destino';

// Compras vuelve a ser una sección (Santiago, 2026-11-30, pedido 199): cada compra tiene su ficha.
describe('enlaceDeLaCompra', () => {
  it('lleva a la ficha de la compra, en Compras', () => {
    expect(enlaceDeLaCompra('c1')).toBe('/admin/compras/c1');
  });
});
