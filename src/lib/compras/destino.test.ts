import { describe, expect, it } from 'vitest';
import { enlaceDeLaCompra, enlaceParaEditarDesdeElGasto } from './destino';

// Compras vuelve a ser una sección (Santiago, 2026-11-30, pedido 199): cada compra tiene su ficha.
describe('enlaceDeLaCompra', () => {
  it('lleva a la ficha de la compra, en Compras', () => {
    expect(enlaceDeLaCompra('c1')).toBe('/admin/compras/c1');
  });

  // Santiago, 2026-12-19 (pedido 232): desde su gasto se edita, y se vuelve al gasto.
  it('desde el gasto, a editarla', () => {
    expect(enlaceParaEditarDesdeElGasto('c1')).toBe('/admin/compras/c1/editar?desde=gasto');
  });
});
