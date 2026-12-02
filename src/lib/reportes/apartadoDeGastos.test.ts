import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Santiago, 2026-11-28 (pedido 158): Gastos no lleva la tabla Por día; lo de cada día está en el
// gráfico Día a día.
const pantalla = readFileSync('src/app/admin/(panel)/reportes/gastos/page.tsx', 'utf8');

describe('el apartado de Gastos', () => {
  it('no tiene la tabla Por día, pero sí el gráfico del período', () => {
    expect(pantalla).not.toContain('TablaDelPeriodo');
    expect(pantalla).toContain('GraficoDelPeriodo');
  });

  it('Por categoría va en torta y Por proveedor en barras de colores', () => {
    expect(pantalla.match(/\btorta\b/g)).toHaveLength(1);
    expect(pantalla.match(/colorido/g)).toHaveLength(1);
  });
});
