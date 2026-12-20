import { describe, expect, it } from 'vitest';
import { vueltaDesde } from './vuelta';

// La página de «no existe» es una sola para la carta y el panel (pedido 238): el botón lleva a
// donde estaba cada uno.
describe('vueltaDesde', () => {
  it('desde el panel, vuelve al panel', () => {
    expect(vueltaDesde('/admin/no-existe')).toEqual({ href: '/admin', texto: 'Volver al panel' });
    expect(vueltaDesde('/admin')).toEqual({ href: '/admin', texto: 'Volver al panel' });
  });

  it('desde cualquier otra dirección, al menú', () => {
    expect(vueltaDesde('/no-existe')).toEqual({ href: '/', texto: 'Ver el menú' });
    expect(vueltaDesde('/administrar')).toEqual({ href: '/', texto: 'Ver el menú' });
  });
});
