import { describe, expect, it } from 'vitest';
import { adondeVolver } from './edicion';

// Compras vuelve a ser una sección (pedido 199): al guardar se vuelve a la ficha de la compra, o a
// la ventana de pago si se venía de ahí.
describe('adónde vuelve después de editar lo que vino', () => {
  it('a la ficha de la compra', () => {
    expect(adondeVolver({ compraId: 'c1', porPagarId: 'p1' })).toBe('/admin/compras/c1');
  });

  it('desde la ventana de pago, a esa ventana', () => {
    expect(adondeVolver({ compraId: 'c1', porPagarId: 'p1' }, true)).toBe('/admin/gastos?pagar=p1');
    expect(adondeVolver({ compraId: 'c1', porPagarId: null }, true)).toBe('/admin/compras/c1');
  });
});
