import { describe, expect, it } from 'vitest';
import type { CategoriaDelPanel, ProductoDelPanel } from './panel';
import { cifrasDelMenu, estadoDelProducto, preciosDeLaFila } from './tablero';

const producto = (extra: Partial<ProductoDelPanel> = {}): ProductoDelPanel => ({
  id: 'p',
  nombre: 'Medialuna',
  descripcion: null,
  etiqueta: null,
  visible: true,
  conPrecio: true,
  precios: [],
  ...extra,
});

const categoria = (productos: ProductoDelPanel[], visible = true): CategoriaDelPanel => ({
  id: 'c',
  nombre: 'Facturas',
  subtitulo: null,
  foto: null,
  icono: '🥐',
  visible,
  presentaciones: [],
  compartidos: [],
  productos,
});

// El frente de Menú desde cero, con la estética de Gastos (Santiago, 2026-11-22).
describe('cifrasDelMenu', () => {
  it('cuenta categorías y productos, cuántos se ven en la carta y cuántos no tienen precio', () => {
    const menu = [
      categoria([producto(), producto({ visible: false }), producto({ conPrecio: false })]),
      categoria([producto()], false),
    ];
    expect(cifrasDelMenu(menu)).toEqual({
      categorias: 2,
      categoriasVisibles: 1,
      productos: 4,
      enLaCarta: 1,
      ocultos: 1,
      sinPrecio: 1,
      fuera: 3,
    });
  });

  it('oculto y sin precio a la vez, cuenta una sola vez (pedido 242)', () => {
    const menu = [categoria([producto({ visible: false, conPrecio: false })])];
    expect(cifrasDelMenu(menu)).toMatchObject({ ocultos: 1, sinPrecio: 1, fuera: 1 });
  });

  it('un producto visible de una categoría oculta no está en la carta', () => {
    expect(cifrasDelMenu([categoria([producto()], false)]).enLaCarta).toBe(0);
  });
});

describe('estadoDelProducto', () => {
  it('sin precio manda sobre oculto, y oculto sobre visible', () => {
    expect(estadoDelProducto(producto({ conPrecio: false, visible: false }), true)).toEqual({
      texto: 'Sin precio',
      tono: 'mal',
    });
    expect(estadoDelProducto(producto({ visible: false }), true)).toEqual({
      texto: 'Oculto',
      tono: 'apagado',
    });
    expect(estadoDelProducto(producto(), true)).toEqual({ texto: 'En la carta', tono: 'bien' });
  });

  it('con la categoría oculta no está en la carta (pedido 242)', () => {
    expect(estadoDelProducto(producto(), false)).toEqual({
      texto: 'Categoría oculta',
      tono: 'apagado',
    });
  });
});

describe('preciosDeLaFila', () => {
  it('cada forma con su precio en pesos, y si es propio o de la categoría', () => {
    const precios = [
      { presentacionId: 'a', presentacion: 'Docena', montoCentavos: 1200000, origen: 'propio' },
      { presentacionId: 'b', presentacion: 'Unidad', montoCentavos: 110000, origen: 'compartido' },
      { presentacionId: 'c', presentacion: 'Media', montoCentavos: null, origen: null },
    ] as const;
    // El propio lo dice con palabras, no solo con el tono (pedido 214).
    expect(preciosDeLaFila([...precios])).toEqual([
      { forma: 'Docena', monto: '$12.000', propio: true, texto: 'Docena $12.000 · propio' },
      { forma: 'Unidad', monto: '$1.100', propio: false, texto: 'Unidad $1.100' },
      { forma: 'Media', monto: 'sin precio', propio: false, texto: 'Media sin precio' },
    ]);
  });
});
