import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// En lugar de una columna «Fondo»: con cuánto inició la caja, con cuánto cerró y los retiros
// (Santiago, 2026-11-21).
describe('las columnas de la lista de cierres', () => {
  const fuente = readFileSync('src/app/admin/(panel)/caja/FilasDeCierres.tsx', 'utf8');

  it('muestran con cuánto inició y con cuánto cerró la caja, y después los retiros', () => {
    const inicio = fuente.indexOf("titulo: 'Inició con'");
    const cierre = fuente.indexOf("titulo: 'Cerró con'");
    const retiros = fuente.indexOf("titulo: 'Retiros'");
    expect(inicio).toBeGreaterThan(-1);
    expect(cierre).toBeGreaterThan(inicio);
    expect(retiros).toBeGreaterThan(cierre);
  });

  it('cerró con lo que quedó en la caja para el turno siguiente', () => {
    expect(fuente).toContain('quedaEnCajaCentavos');
  });

  it('la diferencia dice también qué tipo de venta no dio (pedido 240)', () => {
    expect(fuente).toContain('textosDeControles(cierre.controles)');
  });

  it('ya no tienen una sola columna de Fondo', () => {
    expect(fuente).not.toContain("titulo: 'Fondo'");
  });
});
