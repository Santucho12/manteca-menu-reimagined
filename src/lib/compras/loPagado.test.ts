import { describe, expect, it } from 'vitest';
import { estadoDeLaCompra, textoDeLoPagado } from './loPagado';

// Santiago, 2026-12-20 (pedido 235): la ficha de la compra dice cuánto se pagó y cuánto de eso fue
// con saldo a favor del proveedor.
const pago = { pagadoCentavos: 15_000_000, conSaldoCentavos: 0, quedanCentavos: 0 };

describe('lo pagado, en la ficha de la compra', () => {
  it('dice cuánto se pagó', () => {
    expect(textoDeLoPagado(pago)).toBe('Pagaste $150.000,00.');
  });

  it('si se usó saldo a favor, dice cuánto', () => {
    expect(textoDeLoPagado({ ...pago, conSaldoCentavos: 5_000_000 })).toBe(
      'Pagaste $150.000,00 ($50.000,00 con saldo a favor).',
    );
  });

  it('pagada en parte, dice lo que falta', () => {
    expect(textoDeLoPagado({ ...pago, quedanCentavos: 2_000_000 })).toBe(
      'Pagaste $150.000,00. Faltan $20.000,00.',
    );
  });
});

describe('el estado, al lado del título', () => {
  const compra = { anulado: false, pagada: true, vencimiento: '2026-12-27' };

  it('con algo por pagar no dice que está pagada', () => {
    expect(estadoDeLaCompra(compra, { ...pago, quedanCentavos: 1 }, '2026-12-20')).toEqual({
      texto: 'Pagada en parte',
      tono: 'naranja',
    });
  });

  it('entera o sin pagar, dice lo mismo que la lista', () => {
    expect(estadoDeLaCompra(compra, pago, '2026-12-20').texto).toBe('Pagada');
    const sinPagar = { ...compra, pagada: false };
    expect(estadoDeLaCompra(sinPagar, null, '2026-12-20').texto).toBe('En 7 días');
  });
});
