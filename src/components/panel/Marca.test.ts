import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// En la barra lateral, el logo sin "Sistema de gestión" (Santiago, 2026-11-20), a 116 px (2026-11-22).
const fuente = readFileSync('src/components/panel/Marca.tsx', 'utf8');
const lateral = /lateral: \{([^}]*)\}/.exec(fuente)?.[1] ?? '';

describe('la marca de la barra lateral', () => {
  it('el logo mide 116 px de ancho', () => {
    expect(lateral).toContain("logo: 'w-[116px]'");
  });

  it('no lleva el lema', () => {
    expect(lateral).toContain('lema: null');
  });
});
