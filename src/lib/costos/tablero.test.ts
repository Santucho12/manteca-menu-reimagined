import { describe, expect, it } from 'vitest';
import type { PresentacionConCosto, ProductoConCosto } from './consultas';
import { cifrasDeCostos } from './tablero';

const presentacion = (extra: Partial<PresentacionConCosto> = {}): PresentacionConCosto => ({
  presentacionId: 'p',
  nombre: 'Unidad',
  unidades: 1,
  gramos: null,
  estado: 'ok',
  costo: 1000,
  precio: 4000,
  ganancia: 3000,
  porcentaje: 75,
  sugerido: 3000,
  debajo: false,
  motivo: null,
  ...extra,
});

const producto = (presentaciones: PresentacionConCosto[]): ProductoConCosto => ({
  productoId: 'x',
  producto: 'Medialuna',
  categoria: 'Facturas',
  categoriaOrden: 0,
  presentaciones,
});

// Costos desde cero con la estética de Gastos (Santiago, 2026-11-22).
describe('cifrasDeCostos', () => {
  it('cuenta los productos, los que quedan debajo del mínimo y los que no tienen costo, y promedia lo que deja', () => {
    const filas = [
      producto([presentacion({ porcentaje: 70 }), presentacion({ porcentaje: 40, debajo: true })]),
      producto([
        presentacion({
          costo: null,
          porcentaje: null,
          estado: 'sin_receta',
          motivo: 'Falta la receta',
        }),
      ]),
      producto([presentacion({ porcentaje: 60 })]),
    ];
    expect(cifrasDeCostos(filas)).toEqual({
      productos: 3,
      debajo: 1,
      sinCosto: 1,
      promedio: 56.666666666666664,
    });
  });

  it('sin ningún porcentaje, el promedio es nulo', () => {
    expect(cifrasDeCostos([]).promedio).toBeNull();
  });
});
