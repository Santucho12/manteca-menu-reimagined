import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Santiago, 2026-11-28: el pie con el nombre tiene siempre el aspecto que antes tenia solo con
// el mouse encima: tarjeta blanca con borde (la sombra sigue solo con el mouse encima), y la inicial en un circulo.
const pie = readFileSync('src/components/panel/PieDeSesion.tsx', 'utf8');

describe('el pie de la sesion', () => {
  it('es una tarjeta blanca; el borde y la sombra, solo con el mouse encima (pedido 153)', () => {
    // El borde está siempre, transparente, para que la tarjeta no salte al aparecer.
    expect(pie).toContain('rounded-2xl bg-white border border-transparent hover:border-border');
    expect(pie).toContain('transition-[box-shadow,border-color]');
    expect(pie).toContain('hover:shadow-lg hover:shadow-slate-900/15');
    expect(pie).not.toContain(' shadow-lg');
    expect(pie).not.toContain('hover:bg-white');
  });

  // Santiago, 2026-12-22 (pedido 245): el circulo, gris claro y no de color.
  it('la inicial va en un circulo gris claro', () => {
    expect(pie).toContain('bg-slate-200 flex items-center justify-center text-slate-600');
    expect(pie).not.toContain('bg-primary');
  });
});
