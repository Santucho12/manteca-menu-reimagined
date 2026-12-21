import { describe, expect, it } from 'vitest';
import { recetasPorInsumo, usosDelInsumo } from './usos';

const renglon = (insumo: string, receta: string, cambios = {}) => ({
  insumo_id: insumo,
  recetas: {
    id: receta,
    activo: true,
    producto_id: 'p1',
    productos: { nombre: 'Medialuna', activo: true },
    presentaciones: null,
    ...cambios,
  },
});
const enPreparacion = (insumo: string, id: string, activo = true) => ({
  insumo_id: insumo,
  preparacion: { id, nombre: 'Crema pastelera', activo },
});

describe('recetasPorInsumo', () => {
  it('cuenta en cuantas recetas activas esta cada insumo', () => {
    const conteo = recetasPorInsumo({
      recetas: [
        renglon('harina', 'r1'),
        renglon('harina', 'r2'),
        renglon('manteca', 'r1'),
        renglon('harina', 'r3', { activo: false }),
      ],
      preparaciones: [],
    });
    expect(conteo.get('harina')).toBe(2);
    expect(conteo.get('manteca')).toBe(1);
    expect(conteo.get('azucar')).toBeUndefined();
  });

  // Pedido 242: la crema de leche, que va solo en una preparación, decía «En recetas 0».
  it('las preparaciones también son recetas', () => {
    const conteo = recetasPorInsumo({
      recetas: [renglon('harina', 'r1')],
      preparaciones: [enPreparacion('harina', 'c'), enPreparacion('crema', 'c', false)],
    });
    expect(conteo.get('harina')).toBe(2);
    expect(conteo.get('crema')).toBeUndefined();
  });
});

describe('usosDelInsumo', () => {
  it('los productos y las preparaciones que lo usan, cada uno con su enlace', () => {
    expect(
      usosDelInsumo({
        recetas: [
          renglon('harina', 'r1'),
          renglon('harina', 'r2', { presentaciones: { nombre: 'Docena' } }),
          renglon('harina', 'r3', { activo: false }),
        ],
        preparaciones: [enPreparacion('harina', 'c')],
      }),
    ).toEqual([
      {
        id: 'r1',
        nombre: 'Medialuna',
        detalle: 'Receta del producto',
        enlace: '/admin/costos/productos/p1',
      },
      {
        id: 'r2',
        nombre: 'Medialuna',
        detalle: 'Receta propia de Docena',
        enlace: '/admin/costos/productos/p1',
      },
      {
        id: 'c',
        nombre: 'Crema pastelera',
        detalle: 'Preparación',
        enlace: '/admin/costos/preparaciones/c',
      },
    ]);
  });

  it('un producto desactivado no tiene ficha: se dice, sin enlace', () => {
    const apagado = renglon('harina', 'r1', { productos: { nombre: 'Rosca', activo: false } });
    expect(usosDelInsumo({ recetas: [apagado], preparaciones: [] })).toEqual([
      { id: 'r1', nombre: 'Rosca', detalle: 'Producto desactivado', enlace: null },
    ]);
  });
});
