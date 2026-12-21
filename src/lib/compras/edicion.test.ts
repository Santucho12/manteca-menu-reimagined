import { describe, expect, it } from 'vitest';
import { adondeVolver, alGuardar, desdeDonde } from './edicion';

// Compras vuelve a ser una sección (pedido 199): al guardar se vuelve a la ficha de la compra, o a
// la ventana de pago si se venía de ahí.
describe('adónde vuelve después de editar lo que vino', () => {
  const porPagar = { compraId: 'c1', porPagarId: 'p1', pagoId: null };

  it('a la ficha de la compra', () => {
    expect(adondeVolver({ ...porPagar })).toBe('/admin/compras/c1');
  });

  it('desde la ventana de pago, a esa ventana', () => {
    expect(adondeVolver(porPagar, 'pago')).toBe('/admin/gastos?pagar=p1');
    expect(adondeVolver({ ...porPagar, porPagarId: null }, 'pago')).toBe('/admin/compras/c1');
  });

  // Santiago, 2026-12-19 (pedido 232): se edita desde la ficha del gasto y se vuelve a ella.
  it('desde la ficha del gasto, a esa ficha; por pagar, a la de lo por pagar', () => {
    expect(adondeVolver({ ...porPagar, pagoId: 'g1' }, 'gasto')).toBe('/admin/gastos/g1');
    expect(adondeVolver(porPagar, 'gasto')).toBe('/admin/gastos/por-pagar/p1');
  });

  // Santiago, 2026-12-22 (pedido 244): por pagar, guardar vuelve a la ventana de pago abierta.
  it('al guardar sin pagar, desde el pago o desde su gasto, vuelve a la ventana de pago', () => {
    expect(alGuardar(porPagar, 'gasto')).toBe('/admin/gastos?pagar=p1');
    expect(alGuardar(porPagar, 'pago')).toBe('/admin/gastos?pagar=p1');
    expect(alGuardar({ ...porPagar, pagoId: 'g1' }, 'gasto')).toBe('/admin/gastos/g1');
    expect(alGuardar(porPagar)).toBe('/admin/compras/c1');
  });

  it('de dónde se viene sale de la dirección', () => {
    expect(desdeDonde({ pagar: '1' })).toBe('pago');
    expect(desdeDonde({ desde: 'gasto' })).toBe('gasto');
    expect(desdeDonde({ desde: 'otra cosa' })).toBeNull();
    expect(desdeDonde({})).toBeNull();
  });
});
