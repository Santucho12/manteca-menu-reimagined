import { describe, expect, it } from 'vitest';
import { textoDelCostoDePreparacion } from './costoDePreparacion';

// Lo que cuesta cada gramo, mililitro o unidad de una preparación (pedido 221).
describe('textoDelCostoDePreparacion', () => {
  it('dice cuánto cuesta cada unidad de medida, o por qué no hay costo', () => {
    expect(textoDelCostoDePreparacion(500, 'g')).toBe('$5,00 el g');
    expect(textoDelCostoDePreparacion(12.4, 'ml')).toBe('$0,12 el ml');
    expect(textoDelCostoDePreparacion(35_000, 'unidad')).toBe('$350,00 la unidad');
    expect(textoDelCostoDePreparacion(null, 'g')).toBe('Un insumo no tiene precio');
  });
});
