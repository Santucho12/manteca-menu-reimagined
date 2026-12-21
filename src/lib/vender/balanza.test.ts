import { describe, expect, it } from 'vitest';
import { gramosEscritos, pasoDePeso } from './balanza';

// Borrar 250 y escribir 300 dejaba 1.300 g (revisión general, punto 3, pedido 239).
describe('gramosEscritos', () => {
  it('lee el peso con o sin punto de miles', () => {
    expect(gramosEscritos('300')).toBe(300);
    expect(gramosEscritos('1.300')).toBe(1300);
  });

  it('vacío, cero o de más no es un peso', () => {
    expect([gramosEscritos(''), gramosEscritos('0'), gramosEscritos('100.000')]).toEqual([
      null,
      null,
      null,
    ]);
  });
});

describe('pasoDePeso', () => {
  it('suma y resta de a 50 sin salirse de 1 g a 99.999 g', () => {
    expect(pasoDePeso('250', 50)).toBe('300');
    expect(pasoDePeso('30', -50)).toBe('1');
    expect(pasoDePeso('', 50)).toBe('50');
    expect(pasoDePeso('99.990', 50)).toBe('99.999');
  });
});
