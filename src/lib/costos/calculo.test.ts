import { describe, expect, it } from 'vitest';
import { filaDeCosto, precioSugerido, textoDelPorcentaje } from './calculo';

// Recargo sobre el costo, no margen sobre el precio (Santiago, 2026-12-10, pedido 222).
const RECARGOS = { objetivo: 200, minimo: 100 };

describe('filaDeCosto', () => {
  it('costo $300 y precio $900 dejan $600, un recargo de 200 %', () => {
    expect(filaDeCosto({ costo: 30_000, precio: 90_000, estado: 'ok' }, RECARGOS)).toEqual({
      costo: 30_000,
      precio: 90_000,
      ganancia: 60_000,
      porcentaje: 200,
      sugerido: 90_000,
      debajo: false,
      motivo: null,
    });
  });

  it('debajo del recargo minimo se marca', () => {
    const fila = filaDeCosto({ costo: 60_000, precio: 100_000, estado: 'ok' }, RECARGOS);
    expect(fila).toMatchObject({ ganancia: 40_000, debajo: true });
    expect(fila.porcentaje).toBeCloseTo(66.67, 1);
  });

  it('justo en el minimo no se marca', () => {
    const fila = filaDeCosto({ costo: 50_000, precio: 100_000, estado: 'ok' }, RECARGOS);
    expect(fila).toMatchObject({ porcentaje: 100, debajo: false });
  });

  it('con costo cero no hay porcentaje', () => {
    const fila = filaDeCosto({ costo: 0, precio: 100_000, estado: 'ok' }, RECARGOS);
    expect(fila).toMatchObject({ porcentaje: null, debajo: false });
  });

  it('sin costo dice por que, y sin precio tambien', () => {
    expect(
      filaDeCosto({ costo: null, precio: 100_000, estado: 'sin_receta' }, RECARGOS),
    ).toMatchObject({ ganancia: null, sugerido: null, debajo: false, motivo: 'Falta la receta' });
    expect(filaDeCosto({ costo: null, precio: 1, estado: 'sin_unidades' }, RECARGOS).motivo).toBe(
      'Falta la medida en el Menú o una receta propia',
    );
    expect(
      filaDeCosto({ costo: null, precio: 1, estado: 'insumo_sin_precio' }, RECARGOS).motivo,
    ).toBe('Un insumo no tiene precio');
    const sinPrecio = filaDeCosto({ costo: 30_000, precio: null, estado: 'ok' }, RECARGOS);
    expect(sinPrecio).toMatchObject({
      ganancia: null,
      sugerido: 90_000,
      motivo: 'Sin precio en el menú',
    });
  });
});

describe('precioSugerido', () => {
  it('es costo x (1 + recargo), redondeado hacia arriba a $100', () => {
    expect(precioSugerido(30_000, 200)).toBe(90_000);
    // $350 x 2,86 = $1.001: sube a $1.100.
    expect(precioSugerido(35_000, 186)).toBe(110_000);
  });
});

describe('textoDelPorcentaje', () => {
  it('muestra un decimal si hace falta', () => {
    expect(textoDelPorcentaje(65)).toBe('65 %');
    expect(textoDelPorcentaje(33.3333)).toBe('33,3 %');
    expect(textoDelPorcentaje(-12.5)).toBe('-12,5 %');
  });
});
