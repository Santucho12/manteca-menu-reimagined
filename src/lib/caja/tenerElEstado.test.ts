import { describe, expect, it } from 'vitest';
import type { EstadoDelTurno } from './turnos';
import { trasPreguntar } from './useEstadoDelTurno';

// Si fallaba una lectura, no volvía a preguntar hasta cambiar de pantalla (pedido 239).
describe('trasPreguntar', () => {
  const previo = { hoy: '2026-12-21' } as unknown as EstadoDelTurno;

  it('si no hubo respuesta queda lo de antes, pero distinto: así vuelve a esperar y preguntar', () => {
    expect(trasPreguntar(previo, null)).toEqual(previo);
    expect(trasPreguntar(previo, null)).not.toBe(previo);
  });

  it('con respuesta, vale la nueva', () => {
    const nuevo = { hoy: '2026-12-22' } as unknown as EstadoDelTurno;
    expect(trasPreguntar(previo, nuevo)).toBe(nuevo);
  });
});
