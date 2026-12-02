import { describe, expect, it } from 'vitest';
import { AYUDAS } from './ayudas';

describe('la ayuda del Menú (pedido 130)', () => {
  it('cuenta que una categoría y un producto nuevos arrancan mostrándose', () => {
    const texto = AYUDAS.menu.temas.flatMap((t) => t.puntos).join(' ');
    expect(texto).toContain('arrancan con la carta activada');
    expect(texto).not.toContain('se crea oculta');
  });
});
