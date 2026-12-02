import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Revisión de Inicio (Santiago, 2026-11-26, pedido 126): en la tarjeta angosta la leyenda de la
// torta cortaba «Alquiler» a mitad de palabra porque se ponía al lado del gráfico por el ancho de
// la pantalla y no por el ancho de la tarjeta.
describe('la torta de gastos por categoría', () => {
  const codigo = readFileSync(join(__dirname, 'GastosEnTorta.tsx'), 'utf8');

  it('pone la leyenda al lado solo si la tarjeta es ancha', () => {
    expect(codigo).toContain('@container');
    expect(codigo).toContain('@md:flex-row');
    expect(codigo).not.toContain('sm:flex-row');
  });

  it('no parte una palabra por la mitad', () => {
    expect(codigo).not.toContain('wrap-break-word');
  });
});
