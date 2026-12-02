import { describe, expect, it } from 'vitest';
import { AYUDAS_DE_COMPRAS } from './ayudasDeCompras';

// Revisión del módulo Costos (Santiago, 2026-11-26, pedido 126).
describe('el «Cómo funciona» de Costos', () => {
  it('cuenta lo que Inicio avisa de Costos y el número del menú de la izquierda', () => {
    const texto = AYUDAS_DE_COMPRAS.costos!.temas.flatMap((tema) => tema.puntos).join(' ');
    expect(texto).toContain('Inicio avisa');
    expect(texto).toContain('sin receta');
    expect(texto).toContain('menú de la izquierda');
  });
});
