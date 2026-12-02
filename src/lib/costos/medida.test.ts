import { describe, expect, it } from 'vitest';
import { ayudaDelRinde, rindeEnGramos, textoDeLaMedida } from './medida';

const cuarto = { unidades: null, gramos: 250 };
const unidad = { unidades: 1, gramos: null };
const sinMedida = { unidades: null, gramos: null };

describe('textoDeLaMedida', () => {
  it('dice cuanto es la forma segun el Menu', () => {
    expect(textoDeLaMedida({ unidades: 12, gramos: null })).toBe('12 unidades');
    expect(textoDeLaMedida(unidad)).toBe('1 unidad');
    expect(textoDeLaMedida(cuarto)).toBe('250 g');
    expect(textoDeLaMedida({ unidades: null, gramos: 1000 })).toBe('1.000 g');
  });

  it('sin medida en el Menu no dice nada', () => {
    expect(textoDeLaMedida(sinMedida)).toBeNull();
  });
});

describe('rindeEnGramos', () => {
  it('la receta rinde en gramos si la categoria se vende solo por peso', () => {
    expect(rindeEnGramos([cuarto])).toBe(true);
    expect(rindeEnGramos([cuarto, sinMedida])).toBe(true);
  });

  it('con alguna forma por unidad, o sin medidas, rinde en unidades', () => {
    expect(rindeEnGramos([unidad, cuarto])).toBe(false);
    expect(rindeEnGramos([unidad])).toBe(false);
    expect(rindeEnGramos([sinMedida])).toBe(false);
    expect(rindeEnGramos([])).toBe(false);
  });
});

describe('ayudaDelRinde', () => {
  it('en gramos lo dice; si no, habla de unidades', () => {
    expect(ayudaDelRinde(true)).toBe(
      'Cuántos gramos salen de esta receta: lo que se vende por peso usa el costo de un gramo.',
    );
    expect(ayudaDelRinde(false)).toBe('Cuántas unidades salen de esta receta.');
  });
});
