import { describe, expect, it } from 'vitest';
import { horaYDia } from './textos';

// La ficha de cada movimiento en la Auditoría rehecha (Santiago, 2026-11-21).
describe('horaYDia', () => {
  it('la hora y el día del movimiento, en Argentina', () => {
    expect(horaYDia('2026-11-21T03:05:00Z')).toEqual({ hora: '00:05', dia: '21/11' });
    expect(horaYDia('2026-11-21T02:59:00Z')).toEqual({ hora: '23:59', dia: '20/11' });
  });
});
