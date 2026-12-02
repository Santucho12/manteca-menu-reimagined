import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Santiago, 2026-11-28: «Bajá para agregar un insumo» baja con una transición suave, con el mismo
// scroll suave del panel, y deja el foco en el botón sin saltar.
const scroll = readFileSync('src/lib/panel/scrollSuave.ts', 'utf8');
const receta = readFileSync(
  'src/app/admin/(panel)/costos/productos/[id]/FormularioDeReceta.tsx',
  'utf8',
);

describe('bajar suave hasta un elemento', () => {
  it('usa el scroll suave del panel y, sin él, el del navegador', () => {
    expect(scroll).toContain('export function bajarSuaveHasta');
    expect(scroll).toContain('lenis.scrollTo(destino');
    expect(scroll).toContain("behavior: 'smooth'");
    expect(scroll).toContain('focus({ preventScroll: true })');
  });

  it('el aviso de la receta lo usa en lugar del salto del enlace', () => {
    expect(receta).toContain('preventDefault()');
    expect(receta).toContain('bajarSuaveHasta(destino)');
  });
});
