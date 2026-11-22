import { describe, expect, it } from 'vitest';
import { pagosDeLaVenta, productosDeLaVenta } from './ventaResumida';

// Santiago, 2026-11-22: una venta es una sola tarjeta en Auditoría, con lo que llevó y cómo se pagó.
describe('productosDeLaVenta', () => {
  it('lista lo que llevó, con la cantidad', () => {
    expect(
      productosDeLaVenta([
        { descripcion: 'Medialuna · Docena', cantidad: 1 },
        { descripcion: 'Café', cantidad: 2.5 },
      ]),
    ).toBe('Medialuna · Docena × 1, Café × 2,5');
  });

  it('con más de tres, cuenta cuántos más', () => {
    const cinco = ['A', 'B', 'C', 'D', 'E'].map((descripcion) => ({ descripcion, cantidad: 1 }));
    expect(productosDeLaVenta(cinco)).toBe('A × 1, B × 1, C × 1 y 2 más');
    expect(productosDeLaVenta([])).toBe('');
  });
});

describe('pagosDeLaVenta', () => {
  it('dice con qué medio se pagó y cuánto, y suma si fueron dos', () => {
    expect(pagosDeLaVenta([{ medio: 'efectivo', monto_centavos: 840000 }])).toBe(
      'Efectivo $8.400,00',
    );
    expect(
      pagosDeLaVenta([
        { medio: 'efectivo', monto_centavos: 500000 },
        { medio: 'credito', monto_centavos: 340000 },
      ]),
    ).toBe('Efectivo $5.000,00 + Tarjeta de crédito $3.400,00');
  });
});
