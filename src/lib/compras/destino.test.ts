import { describe, expect, it } from 'vitest';
import { destinoDeLaCompra, enlaceDeLaCompra } from './destino';

// Sin la seccion Compras (pedido 118), una compra se ve en su gasto, y un pedido en su proveedor.
const compra = {
  gastoId: null,
  pagoId: null,
  porPagarId: null,
  proveedorId: 'p1',
};

describe('destinoDeLaCompra', () => {
  it('lleva al gasto de la compra, o al pago de lo que quedo por pagar', () => {
    expect(destinoDeLaCompra({ ...compra, gastoId: 'g1' })).toBe('/admin/gastos/g1');
    expect(destinoDeLaCompra({ ...compra, porPagarId: 'x', pagoId: 'g2' })).toBe(
      '/admin/gastos/g2',
    );
  });

  it('lo que todavia esta por pagar se ve en Gastos, y un pedido en la ficha del proveedor', () => {
    expect(destinoDeLaCompra({ ...compra, porPagarId: 'x' })).toBe('/admin/gastos');
    expect(destinoDeLaCompra(compra)).toBe('/admin/proveedores/p1');
  });
});

describe('enlaceDeLaCompra', () => {
  it('cada compra tiene su direccion dentro de Gastos', () => {
    expect(enlaceDeLaCompra('c1')).toBe('/admin/gastos/compra/c1');
  });
});
