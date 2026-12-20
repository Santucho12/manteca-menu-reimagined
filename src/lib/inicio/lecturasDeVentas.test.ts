import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Santiago, 2026-12-20 (pedido 234): esta lectura va en el marco de todas las pantallas del panel.
// Buscando en los renglones repasaba todas las ventas de la historia, y la base la cortaba.
describe('el aviso de los precios bajados', () => {
  it('busca en las ventas de hoy, no en los renglones de toda la historia', () => {
    const codigo = readFileSync('src/lib/inicio/lecturasDeVentas.ts', 'utf8');
    expect(codigo).not.toContain(".from('renglones_de_venta')");
  });
});
