import { describe, expect, it } from 'vitest';
import { ayudaDeLaCantidad, cambioDeInsumo } from './renglon';

const insumos = [
  { id: 'm', nombre: 'Manteca', unidad: 'g' as const },
  { id: 'h', nombre: 'Harina 0000', unidad: 'g' as const },
];

describe('la cantidad de un insumo (Santiago, 2026-11-28)', () => {
  it('dice cuánto es una unidad grande, según la unidad del insumo', () => {
    expect(ayudaDeLaCantidad('g')).toBe('En gramos: 1 kg = 1.000 g.');
    expect(ayudaDeLaCantidad('ml')).toBe('En ml: 1 litro = 1.000 ml.');
    expect(ayudaDeLaCantidad('unidad')).toBe('En unidades: 1 huevo = 1.');
    expect(ayudaDeLaCantidad(null)).toBeUndefined();
  });
});

describe('cambiar el insumo de un renglón pide confirmar', () => {
  it('si ya había uno elegido, pregunta con los dos nombres', () => {
    expect(cambioDeInsumo('m', 'h', insumos)).toEqual({ desde: 'Manteca', hacia: 'Harina 0000' });
  });

  it('un renglón vacío, o elegir el mismo, no pregunta', () => {
    expect(cambioDeInsumo('', 'h', insumos)).toBeNull();
    expect(cambioDeInsumo('m', 'm', insumos)).toBeNull();
  });
});
