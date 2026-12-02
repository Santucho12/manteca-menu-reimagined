import { describe, expect, it } from 'vitest';
import { FORMAS_COMUNES, formasParaAgregar, fraseDeLaForma } from './formasDeVenta';

// Santiago, 2026-11-22: «cómo se vende» tiene que entenderse sin explicación.
describe('fraseDeLaForma', () => {
  it('dice cuánto trae cada forma, en palabras', () => {
    expect(fraseDeLaForma({ nombre: 'Docena', medida: 'unidades', cantidad: '12' })).toBe(
      'Una Docena trae 12 unidades.',
    );
    expect(fraseDeLaForma({ nombre: 'Unidad', medida: 'unidades', cantidad: '1' })).toBe(
      'Una Unidad trae 1 unidad.',
    );
    expect(fraseDeLaForma({ nombre: 'Por cuarto', medida: 'gramos', cantidad: '250' })).toBe(
      'Por cuarto se cobra por peso: 250 gramos.',
    );
  });

  it('sin nombre o sin medida, dice qué falta', () => {
    expect(fraseDeLaForma({ nombre: '', medida: 'unidades', cantidad: '12' })).toBe(
      'Escribile un nombre, como Docena o Unidad.',
    );
    expect(fraseDeLaForma({ nombre: 'Combo', medida: '', cantidad: '' })).toBe(
      'Combo no lleva medida: se vende entero.',
    );
    expect(fraseDeLaForma({ nombre: 'Docena', medida: 'unidades', cantidad: '' })).toBe(
      'Escribí cuántas unidades trae una Docena.',
    );
  });
});

describe('formasParaAgregar', () => {
  it('ofrece las comunes que todavía no están, sin importar mayúsculas', () => {
    const ofrecidas = formasParaAgregar(['unidad', 'Docena']).map((f) => f.nombre);
    expect(ofrecidas).not.toContain('Unidad');
    expect(ofrecidas).not.toContain('Docena');
    expect(ofrecidas).toContain('Media docena');
    expect(FORMAS_COMUNES.find((f) => f.nombre === 'Por cuarto')).toEqual({
      nombre: 'Por cuarto',
      medida: 'gramos',
      cantidad: '250',
    });
  });
});
