import { describe, expect, it } from 'vitest';
import { enCategorias, extraDeLaVista, opcionesDeLaVista } from './vista';

// Productos arranca por categoría y por producto se elige (Santiago, 2026-11-28, pedido 157).
describe('la vista de Productos', () => {
  it('sin elegir, es por categoría; por producto es vista=productos', () => {
    expect(enCategorias(undefined)).toBe(true);
    expect(enCategorias('categorias')).toBe(true);
    expect(enCategorias('productos')).toBe(false);
  });

  it('la dirección conserva solo la vista por producto', () => {
    expect(extraDeLaVista(true)).toEqual({});
    expect(extraDeLaVista(false)).toEqual({ vista: 'productos' });
  });

  it('las dos mitades: Por categoría a la izquierda y Por producto a la derecha', () => {
    expect(opcionesDeLaVista(true)).toEqual([
      { texto: 'Por categoría', activa: true, extra: {} },
      { texto: 'Por producto', activa: false, extra: { vista: 'productos' } },
    ]);
    expect(opcionesDeLaVista(false).map((o) => o.activa)).toEqual([false, true]);
  });
});
