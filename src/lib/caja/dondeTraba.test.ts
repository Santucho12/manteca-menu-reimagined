import { describe, expect, it } from 'vitest';
import { trabaEnLaRuta } from './dondeTraba';

describe('trabaEnLaRuta', () => {
  it('a Caja la traba en todas sus pantallas salvo Cargar cierre', () => {
    expect(trabaEnLaRuta('caja', '/admin/vender')).toBe(true);
    expect(trabaEnLaRuta('caja', '/admin/caja/mis-cierres')).toBe(true);
    expect(trabaEnLaRuta('caja', '/admin/caja')).toBe(false);
  });

  it.each(['admin', 'encargado'])('al %s, solo en Vender', (estado) => {
    expect(trabaEnLaRuta(estado, '/admin/vender')).toBe(true);
    expect(trabaEnLaRuta(estado, '/admin/gastos')).toBe(false);
  });

  it('a nadie más', () => {
    expect(trabaEnLaRuta('invitado', '/admin/vender')).toBe(false);
  });
});
