import { describe, expect, it } from 'vitest';
import { repartoDeLaDeuda } from './repartoDeLaDeuda';

const tres = [
  { clave: 'a', montoCentavos: 15_000_000 },
  { clave: 'b', montoCentavos: 15_000_000 },
  { clave: 'c', montoCentavos: 15_000_000 },
];

describe('cómo queda el pago de la deuda (pedido 227)', () => {
  it('dos enteras y parte de la tercera', () => {
    expect(repartoDeLaDeuda(tres, 35_000_000)).toEqual({
      debeCentavos: 45_000_000,
      texto: 'Pagás 2 enteras y $50.000,00 de la tercera. Le quedan $100.000,00.',
      error: null,
    });
  });

  it('todo', () => {
    expect(repartoDeLaDeuda(tres, 45_000_000).texto).toBe('Pagás las 3. No le queda deuda.');
  });

  it('una sola entera', () => {
    expect(repartoDeLaDeuda(tres.slice(0, 1), 15_000_000).texto).toBe(
      'Pagás 1. No le queda deuda.',
    );
  });

  // Visto al hacer el pedido 233: con una sin tildar decía que no quedaba deuda.
  it('lo que no se tildó se le sigue debiendo', () => {
    expect(repartoDeLaDeuda(tres.slice(0, 1), 15_000_000, 30_000_000).texto).toBe(
      'Pagás 1. Le quedan $300.000,00.',
    );
    expect(repartoDeLaDeuda(tres.slice(0, 2), 25_000_000, 15_000_000).texto).toBe(
      'Pagás 1 entera y $100.000,00 de la segunda. Le quedan $200.000,00.',
    );
  });

  it('parte de la primera', () => {
    expect(repartoDeLaDeuda(tres, 5_000_000).texto).toBe(
      'Pagás $50.000,00 de la primera. Le quedan $400.000,00.',
    );
  });

  it('no se paga de más', () => {
    expect(repartoDeLaDeuda(tres, 50_000_000)).toMatchObject({
      texto: null,
      error: 'Le debés $450.000,00: no le podés pagar más.',
    });
  });

  it('sin monto o sin nada tildado, no dice nada', () => {
    expect(repartoDeLaDeuda(tres, 0)).toMatchObject({ texto: null, error: null });
    expect(repartoDeLaDeuda([], 1000)).toMatchObject({ texto: null, error: 'Tildá lo que pagás.' });
  });
});
