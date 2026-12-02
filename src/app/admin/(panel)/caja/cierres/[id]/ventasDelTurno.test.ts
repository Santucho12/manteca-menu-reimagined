import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// En el detalle de un cierre, las ventas que entraron en su turno (Santiago, 2026-11-21).
describe('el detalle de un cierre', () => {
  const carpeta = 'src/app/admin/(panel)/caja/cierres/[id]';
  const pagina = readFileSync(`${carpeta}/page.tsx`, 'utf8');

  it('muestra las ventas del turno, con la misma tabla que Ventas', () => {
    const seccion = readFileSync(`${carpeta}/VentasDelTurno.tsx`, 'utf8');
    expect(pagina).toContain('<VentasDelTurno');
    expect(seccion).toContain('Ventas del turno');
    expect(seccion).toContain('<ListaDeVentas');
  });

  it('las lee solo para el admin: Caja cuenta la caja a ciegas', () => {
    expect(pagina).toMatch(/admin \? await paraElAdmin/);
  });

  // Acciones rápidas de la caja (pedido 105): lo anotado en el turno que no quedó en el cierre.
  it('el admin ve también lo que se anotó en el turno y se sacó al cerrar', () => {
    const sacado = readFileSync(`${carpeta}/SacadoDelCierre.tsx`, 'utf8');
    expect(pagina).toContain('<SacadoDelCierre');
    expect(sacado).toContain('Se anotó y se sacó');
  });
});
