import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// La tarjeta tiene alto fijo. Con textos largos (pedido 120) la lista pasaba por encima de
// «Ver todos»: ahora se desplaza adentro y el boton queda siempre a mano.
const avisos = readFileSync('src/components/inicio/Avisos.tsx', 'utf8');

describe('la lista de Para atender', () => {
  it('se desplaza adentro de la tarjeta, sin el desplazamiento suave de la pagina', () => {
    expect(avisos).toMatch(/<ul[^>]*data-lenis-prevent[^>]*overflow-y-auto/);
  });
});
