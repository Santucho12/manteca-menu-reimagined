import { describe, expect, it } from 'vitest';
import { anotarVisita, urlParaVolver } from './ultimasVisitas';

// Santiago, 2026-11-21: al volver a una lista, quedan los filtros con los que se la estaba mirando.
describe('ultimasVisitas', () => {
  it('vuelve a la lista con los filtros de la última vez que se la vio', () => {
    const visitas = anotarVisita({}, '/admin/ventas', '?tipo=local&desde=2026-11-01');
    expect(urlParaVolver(visitas, '/admin/ventas')).toBe(
      '/admin/ventas?tipo=local&desde=2026-11-01',
    );
  });

  it('sin filtros vuelve a la ruta sola, y una lista nunca vista usa el enlace de siempre', () => {
    const visitas = anotarVisita({}, '/admin/gastos', '');
    expect(urlParaVolver(visitas, '/admin/gastos')).toBe('/admin/gastos');
    expect(urlParaVolver(visitas, '/admin/ventas')).toBe('/admin/ventas');
  });

  it('la última visita pisa a la anterior', () => {
    let visitas = anotarVisita({}, '/admin/ventas', '?a=1');
    visitas = anotarVisita(visitas, '/admin/ventas', '?a=2');
    expect(urlParaVolver(visitas, '/admin/ventas')).toBe('/admin/ventas?a=2');
  });
});
