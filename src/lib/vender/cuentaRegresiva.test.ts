import { describe, expect, it } from 'vitest';
import { restarSegundo } from './cuentaRegresiva';

// Santiago, 2026-11-21: con el mouse encima de la ventana del vuelto no se cuentan los segundos.
describe('restarSegundo', () => {
  it('resta un segundo por vez y no baja de cero', () => {
    expect(restarSegundo(5, false)).toBe(4);
    expect(restarSegundo(0, false)).toBe(0);
  });

  it('en pausa se queda donde estaba', () => {
    expect(restarSegundo(3, true)).toBe(3);
  });
});
