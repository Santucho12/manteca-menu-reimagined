import { describe, expect, it } from 'vitest';
import { porcentajeDe } from './ganancia';

describe('porcentajeDe', () => {
  it('el recargo: la ganancia sobre el costo (pedido 222)', () => {
    // Costo $300 y se vendió a $900: ganancia $600, el 200 %.
    expect(porcentajeDe(60_000, 30_000)).toBe(200);
  });

  it('sin nada con costo no hay porcentaje', () => {
    expect(porcentajeDe(0, 0)).toBeNull();
  });

  it('vender por debajo del costo da negativo', () => {
    expect(porcentajeDe(-50_000, 150_000)).toBeCloseTo(-33.33, 1);
  });
});
