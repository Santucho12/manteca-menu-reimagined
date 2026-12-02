import { describe, expect, it } from 'vitest';
import { buscarEnCostos, filtrarCostos, porCategoria, sinLasApagadas } from './lista';

const forma = (id: string) => ({ id, nombre: id });

describe('las formas de venta que muestra Costos (pedido 132)', () => {
  it('una forma apagada en el producto no aparece', () => {
    const apagadas = [{ producto_id: 'capuccino', presentacion_id: 'mediano' }];
    expect(sinLasApagadas([forma('mediano'), forma('grande')], apagadas, 'capuccino')).toEqual([
      forma('grande'),
    ]);
  });

  it('apagada en otro producto no cuenta', () => {
    const apagadas = [{ producto_id: 'otro', presentacion_id: 'mediano' }];
    expect(sinLasApagadas([forma('mediano')], apagadas, 'capuccino')).toEqual([forma('mediano')]);
  });
});

describe('Costos por categoría y con buscador (pedido 133)', () => {
  const fila = (producto: string, categoria: string, categoriaOrden: number) => ({
    producto,
    categoria,
    categoriaOrden,
  });
  const filas = [
    fila('Trenzita', 'Facturas', 0),
    fila('Capuccino', 'Cafetería', 5),
    fila('Americano', 'Cafetería', 5),
    fila('Bola de fraile', 'Facturas', 0),
  ];

  it('agrupa por categoría, en el orden del menú, y cada una por nombre', () => {
    expect(
      porCategoria(filas).map((g) => [g.categoria, g.productos.map((p) => p.producto)]),
    ).toEqual([
      ['Facturas', ['Bola de fraile', 'Trenzita']],
      ['Cafetería', ['Americano', 'Capuccino']],
    ]);
  });

  it('busca en el producto y en la categoría, sin importar tildes ni mayúsculas', () => {
    expect(buscarEnCostos(filas, 'CAFETERIA').map((f) => f.producto)).toEqual([
      'Capuccino',
      'Americano',
    ]);
    expect(buscarEnCostos(filas, 'trenz').map((f) => f.producto)).toEqual(['Trenzita']);
    expect(buscarEnCostos(filas, '')).toHaveLength(4);
  });
});

describe('filtrarCostos (revisión de Costos, 2026-11-28)', () => {
  const forma = (estado: string, debajo = false, costo: number | null = 100) => ({
    estado,
    debajo,
    costo,
  });
  type Forma = ReturnType<typeof forma>;
  const fila = (producto: string, ...presentaciones: Forma[]) => ({
    producto,
    categoria: 'Facturas',
    categoriaOrden: 0,
    presentaciones,
  });
  const filas = [
    fila('Flor', forma('ok', true)),
    fila('Moñito', forma('sin_receta', false, null)),
    fila('Trenzita', forma('ok')),
    fila('Rogel', forma('insumo_sin_precio', false, null)),
  ];

  it('filtra por estado y por lo buscado, sobre la lista entera', () => {
    const nombres = (f: typeof filas) => f.map((x) => x.producto);
    expect(nombres(filtrarCostos(filas, { filtro: 'todos', q: '' }))).toEqual([
      'Flor',
      'Moñito',
      'Trenzita',
      'Rogel',
    ]);
    expect(nombres(filtrarCostos(filas, { filtro: 'debajo', q: '' }))).toEqual(['Flor']);
    // Sin costo muestra lo mismo que cuenta el número Sin costo: cualquier forma sin costo.
    expect(nombres(filtrarCostos(filas, { filtro: 'sin_costo', q: '' }))).toEqual([
      'Moñito',
      'Rogel',
    ]);
    expect(nombres(filtrarCostos(filas, { filtro: 'todos', q: 'monito' }))).toEqual(['Moñito']);
  });
});
