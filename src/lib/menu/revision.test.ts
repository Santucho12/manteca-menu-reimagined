import { describe, expect, it } from 'vitest';
import { textoDeLosCambios, vistaPrevia, type PrecioDelAlcance } from './aumento';
import { avisoAlQuitar } from './formasDeVenta';
import { alcanceDelAumento, type FilasDelMenu } from './panel';
import { preciosDeLaCategoria } from './precios';

// Revisión general del Menú (Santiago, 2026-12-21, pedido 242).
const precio = (id: string, montoCentavos: number): PrecioDelAlcance => ({
  id,
  categoria: 'Panes',
  producto: null,
  presentacion: 'Unidad',
  montoCentavos,
  oculto: false,
});

describe('la vista previa del aumento', () => {
  it('cuenta solo los que cambian: el redondeo puede dejar alguno igual', () => {
    const uno = vistaPrevia([precio('a', 100_000), precio('b', 10_000)], 10, 10_000);
    expect(uno.map((c) => c.nuevoCentavos)).toEqual([110_000, 10_000]);
    expect(textoDeLosCambios(uno)).toBe('1 precio cambia · 1 queda igual');
    const dos = vistaPrevia([precio('a', 100_000), precio('b', 200_000)], 10, 10_000);
    expect(textoDeLosCambios(dos)).toBe('2 precios cambian');
  });

  it('va en el orden del menú: el precio de todos primero, después cada producto', () => {
    const categoria = { subtitulo: null, foto: null, icono: '🥐', visible: true, activo: true };
    const producto = { descripcion: null, etiqueta: null, visible: true, activo: true };
    const filas: FilasDelMenu = {
      categorias: [{ ...categoria, id: 'c', nombre: 'Panes', orden: 0 }],
      presentaciones: [
        { id: 'chico', categoria_id: 'c', nombre: 'Chico', orden: 0, activo: true },
        { id: 'grande', categoria_id: 'c', nombre: 'Grande', orden: 1, activo: true },
      ],
      productos: [
        { ...producto, id: 'p1', categoria_id: 'c', nombre: 'Pan', orden: 0 },
        { ...producto, id: 'p2', categoria_id: 'c', nombre: 'Flauta', orden: 1 },
      ],
      precios: [
        ['5', 'grande', 'p2'],
        ['3', 'grande', 'p1'],
        ['1', 'chico', null],
        ['4', 'chico', 'p2'],
        ['2', 'chico', 'p1'],
      ].map(([id, presentacion_id, producto_id]) => ({
        id: id!,
        presentacion_id: presentacion_id!,
        producto_id: producto_id!,
        monto_centavos: 100_000,
        activo: true,
      })),
    };
    expect(alcanceDelAumento(filas, null).map((p) => p.id)).toEqual(['1', '2', '3', '4', '5']);
  });
});

describe('quitar una forma de venta', () => {
  it('avisa lo que se pierde, solo si ya estaba guardada', () => {
    expect(avisoAlQuitar({ id: 'd', nombre: 'Docena' })).toBe(
      '¿Quitar Docena? Se pierden los precios propios, las recetas y el packaging que tenía. Si después la agregás de nuevo, arranca de cero.',
    );
    expect(avisoAlQuitar({ id: '', nombre: 'Docena' })).toBeNull();
  });
});

describe('los precios al cambiar de categoría', () => {
  const guardados = [{ presentacionId: 'a', monto: '1.500', original: '1.500', seVende: true }];

  it('otra categoría los pide vacíos', () => {
    expect(preciosDeLaCategoria(['b'], guardados)).toEqual([
      { presentacionId: 'b', monto: '', original: '', seVende: true },
    ]);
  });

  it('al volver a la suya sin guardar, están los que tenía', () => {
    expect(preciosDeLaCategoria(['a'], guardados)).toEqual(guardados);
  });
});
