import { describe, expect, it } from 'vitest';
import { porQueNoSePagaTodavia } from './montoDeCompra';

describe('por qué un fijo todavía no se puede quitar (pedido 181)', () => {
  it('dice que es un gasto fijo, cuándo vence y que ese día se habilita', () => {
    expect(porQueNoSePagaTodavia({ fecha: '2026-12-05' })).toBe(
      'Todavía no se puede marcar «No se paga»: es un gasto fijo que vence el 05/12/2026. Se habilita ese día.',
    );
  });
});
