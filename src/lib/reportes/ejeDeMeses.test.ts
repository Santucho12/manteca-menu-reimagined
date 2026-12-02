import { describe, expect, it } from 'vitest';
import { etiquetasDelEje } from './ejeDeMeses';

const meses = (n: number) => Array.from({ length: n }, (_, i) => ({ etiqueta: `m${i + 1}` }));

// Santiago, 2026-11-21: con el año entero, 4 nombres en el eje; el resto, al pasar el mouse.
describe('etiquetasDelEje', () => {
  it('con 4 meses o menos muestra todos', () => {
    expect(etiquetasDelEje(meses(4))).toBeUndefined();
  });

  it('con más muestra uno cada tres, terminando en el último mes', () => {
    expect(etiquetasDelEje(meses(12))).toEqual(['m3', 'm6', 'm9', 'm12']);
    expect(etiquetasDelEje(meses(13))).toEqual(['m4', 'm7', 'm10', 'm13']);
  });
});
