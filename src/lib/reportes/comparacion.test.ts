import { describe, expect, it } from 'vitest';
import { variacion } from './comparacion';

describe('variacion', () => {
  it('calcula la diferencia y el porcentaje con un decimal', () => {
    expect(variacion(150000, 120000)).toEqual({ diferenciaCentavos: 30000, porcentaje: 25 });
    expect(variacion(100000, 300000)).toEqual({
      diferenciaCentavos: -200000,
      porcentaje: -66.7,
    });
  });

  it('contra un resultado negativo, mejorar da un porcentaje positivo', () => {
    expect(variacion(100000, -100000)).toEqual({ diferenciaCentavos: 200000, porcentaje: 200 });
    expect(variacion(-300000, -100000)).toEqual({
      diferenciaCentavos: -200000,
      porcentaje: -200,
    });
  });

  it('sin datos del otro periodo no compara', () => {
    expect(variacion(150000, null)).toBeNull();
  });

  it('contra cero da la diferencia sin porcentaje', () => {
    expect(variacion(150000, 0)).toEqual({ diferenciaCentavos: 150000, porcentaje: null });
  });
});
