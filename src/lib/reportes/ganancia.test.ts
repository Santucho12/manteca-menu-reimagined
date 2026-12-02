import { describe, expect, it } from 'vitest';
import { porcentajeDe } from './ganancia';

describe('porcentajeDe', () => {
  it('la ganancia como parte de lo vendido con costo', () => {
    // Con costo se vendieron $2.000 y dejaron $1.300: el 65 %.
    expect(porcentajeDe(130_000, 70_000)).toBe(65);
  });

  it('sin nada con costo no hay porcentaje', () => {
    expect(porcentajeDe(0, 0)).toBeNull();
  });

  it('vender por debajo del costo da negativo', () => {
    expect(porcentajeDe(-50_000, 150_000)).toBe(-50);
  });
});
