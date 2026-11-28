import { describe, expect, it } from 'vitest';
import { REPORTES } from './lista';

describe('lista de reportes', () => {
  it('son seis apartados, cada uno con su ruta y lo que tiene', () => {
    expect(REPORTES.map((r) => [r.ruta, r.titulo])).toEqual([
      ['/admin/reportes/ventas', 'Ventas'],
      ['/admin/reportes/cobros', 'Cobros'],
      ['/admin/reportes/productos', 'Productos'],
      ['/admin/reportes/gastos', 'Gastos'],
      ['/admin/reportes/caja', 'Caja y equipo'],
      ['/admin/reportes/resultado', 'Balance'],
    ]);
    expect(REPORTES.every((r) => r.pregunta.length > 10)).toBe(true);
  });
});
