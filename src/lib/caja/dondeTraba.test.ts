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

  // Pedido 240: después del cierre de la noche solo se frena vender; el resto se puede mirar.
  it('con la caja del día cerrada traba solo Vender, también a Caja', () => {
    expect(trabaEnLaRuta('caja', '/admin/vender', 'cerrada')).toBe(true);
    expect(trabaEnLaRuta('caja', '/admin/ventas', 'cerrada')).toBe(false);
    expect(trabaEnLaRuta('caja', '/admin/caja/mis-cierres', 'cerrada')).toBe(false);
    expect(trabaEnLaRuta('caja', '/admin/caja/mis-cierres', 'hora')).toBe(true);
    expect(trabaEnLaRuta('admin', '/admin/vender', 'cerrada')).toBe(true);
  });

  it('a nadie más', () => {
    expect(trabaEnLaRuta('invitado', '/admin/vender')).toBe(false);
  });
});
