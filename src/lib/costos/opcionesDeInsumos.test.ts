import { describe, expect, it } from 'vitest';
import { opcionesDeInsumos } from './opcionesDeInsumos';

// Santiago, 2026-12-10: en la lista se ve cuál es una preparación.
describe('opcionesDeInsumos', () => {
  it('marca las preparaciones y deja igual los insumos', () => {
    expect(
      opcionesDeInsumos([
        { id: 'a', nombre: 'Crema pastelera', unidad: 'g', esPreparacion: true },
        { id: 'b', nombre: 'Harina', unidad: 'g', esPreparacion: false },
      ]),
    ).toEqual([
      { valor: '', texto: 'Elegí un insumo' },
      { valor: 'a', texto: 'Crema pastelera (g) · Preparación' },
      { valor: 'b', texto: 'Harina (g)' },
    ]);
  });
});
