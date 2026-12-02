import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Lo que se vende por peso calcula con el costo de un gramo: su receta rinde en gramos (pedido 112).
describe('el Rinde de la receta', () => {
  const carpeta = 'src/app/admin/(panel)/costos/productos/[id]';
  const pagina = readFileSync(`${carpeta}/page.tsx`, 'utf8');
  const formulario = readFileSync(`${carpeta}/FormularioDeReceta.tsx`, 'utf8');

  it('la página elige la ayuda con la medida del Menú; cada receta por tamaño rinde en unidades', () => {
    expect(pagina).toContain('ayudaDelRinde(rindeEnGramos(');
    expect(pagina).toContain('ayudaDelRinde(false)');
  });

  it('el formulario muestra la ayuda que recibe', () => {
    expect(formulario).toContain('ayuda={ayudaDelRinde}');
    expect(formulario).not.toContain('Cuántas unidades salen de esta receta.');
  });
});
