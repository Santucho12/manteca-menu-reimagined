import { describe, expect, it } from 'vitest';
import { textoDelCostoDePreparacion, textoDelRinde } from './costoDePreparacion';

// Lo que cuesta una preparación, por kilo o por litro como en Materia prima (pedidos 221 y 242).
describe('textoDelCostoDePreparacion', () => {
  it('dice cuánto cuesta el kilo, el litro o la unidad, o por qué no hay costo', () => {
    expect(textoDelCostoDePreparacion(500, 'g')).toBe('$5.000,00 el kg');
    expect(textoDelCostoDePreparacion(12.4, 'ml')).toBe('$124,00 el litro');
    expect(textoDelCostoDePreparacion(35_000, 'unidad')).toBe('$350,00 la unidad');
    expect(textoDelCostoDePreparacion(null, 'g')).toBe('Un insumo no tiene precio');
  });
});

describe('textoDelRinde', () => {
  it('en palabras: 12 unidades, 1 unidad, 1.500 g', () => {
    expect(textoDelRinde(12, 'unidad')).toBe('Rinde 12 unidades');
    expect(textoDelRinde(1, 'unidad')).toBe('Rinde 1 unidad');
    expect(textoDelRinde(1500, 'g')).toBe('Rinde 1.500 g');
  });
});
