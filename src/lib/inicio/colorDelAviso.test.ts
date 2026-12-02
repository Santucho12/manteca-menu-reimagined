import { describe, expect, it } from 'vitest';
import { colorDelAviso } from './colorDelAviso';
import { colorDeBarra } from './masVendidos';

// Santiago, 2026-11-21: los íconos de Para atender son todos rojos; cada sección conserva su ícono.
describe('colorDelAviso', () => {
  it('todos los avisos van en rojo y cada uno conserva el nombre de su sección', () => {
    expect(colorDelAviso('/admin/caja/control?x=1').nombre).toBe('caja');
    expect(colorDelAviso('/admin/gastos?pagar=1').nombre).toBe('gastos');
    expect(colorDelAviso('/admin/otra').nombre).toBe('otro');
    for (const enlace of ['/admin/caja', '/admin/gastos', '/admin/ventas', '/admin/otra']) {
      expect(colorDelAviso(enlace).fondo).toContain('rose');
      expect(colorDelAviso(enlace).texto).toContain('rose');
      expect(colorDelAviso(enlace).borde).toContain('rose');
    }
  });
});

describe('colorDeBarra', () => {
  it('todos los puestos de Más vendidos llevan la misma barra azul', () => {
    // Santiago, 2026-11-21: las barras de varios colores no gustaron.
    expect(colorDeBarra()).toContain('bg-blue-500');
  });
});
