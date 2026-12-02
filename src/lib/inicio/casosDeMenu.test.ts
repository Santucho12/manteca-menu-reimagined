import { describe, expect, it } from 'vitest';
import {
  casosDeMenu,
  type DatosDeMenu,
  type FormaDeCarta,
  type ProductoDeCarta,
} from './casosDeMenu';

const forma = (cambios: Partial<FormaDeCarta> = {}): FormaDeCarta => ({
  presentacionId: 'unidad',
  nombre: 'Unidad',
  estado: 'ok',
  precio: 120_000,
  porcentaje: 70,
  debajo: false,
  ...cambios,
});

const producto = (id: string, cambios: Partial<ProductoDeCarta> = {}): ProductoDeCarta => ({
  id,
  nombre: `Producto ${id}`,
  categoriaId: 'facturas',
  categoria: 'Facturas',
  enLaCarta: true,
  formas: [forma()],
  ...cambios,
});

const datos = (cambios: Partial<DatosDeMenu>): DatosDeMenu => ({
  productos: [],
  categoriasVisibles: [],
  masVendidos: [],
  objetivo: 65,
  ...cambios,
});
const casos = (cambios: Partial<DatosDeMenu>) => casosDeMenu(datos(cambios));

describe('forma de venta sin medida', () => {
  const docena = forma({ presentacionId: 'docena', nombre: 'Docena', estado: 'sin_unidades' });

  it('una vez por forma, aunque le pase a varios productos', () => {
    const productos = [producto('a', { formas: [docena] }), producto('b', { formas: [docena] })];
    expect(casos({ productos }).sinMedida).toEqual([
      { categoriaId: 'facturas', categoria: 'Facturas', forma: 'Docena' },
    ]);
  });

  it('si ese producto no se vende en esa forma, no cuenta', () => {
    const productos = [producto('a', { formas: [{ ...docena, precio: null }] })];
    expect(casos({ productos }).sinMedida).toEqual([]);
  });
});

describe('producto sin receta', () => {
  it('el que tiene alguna forma sin receta, como el filtro de Costos', () => {
    const formas = [forma(), forma({ presentacionId: 'd', estado: 'sin_receta' })];
    const productos = [producto('a', { formas }), producto('b')];
    expect(casos({ productos }).sinReceta).toEqual([{ id: 'a', nombre: 'Producto a' }]);
  });
});

describe('un mas vendido que deja poco', () => {
  const con = (id: string, ...formas: Partial<FormaDeCarta>[]) =>
    producto(id, { formas: formas.map((f) => forma(f)) });

  it('de los mas vendidos, los que dejan menos que el objetivo, con su peor forma', () => {
    const productos = [con('a', { porcentaje: 60 }, { porcentaje: 58 }), con('b'), con('c')];
    expect(casos({ productos, masVendidos: ['b', 'a'] }).pocoMargen).toEqual([
      { id: 'a', nombre: 'Producto a', porcentaje: 58 },
    ]);
  });

  it('no repite el que ya esta debajo del margen minimo', () => {
    const productos = [con('a', { porcentaje: 40, debajo: true }, { porcentaje: 60 })];
    expect(casos({ productos, masVendidos: ['a'] }).pocoMargen).toEqual([]);
  });

  it('lo que no es de los mas vendidos, o no tiene costo, no avisa', () => {
    const productos = [con('a', { porcentaje: 55 }), con('b', { porcentaje: null })];
    expect(casos({ productos, masVendidos: ['b'] }).pocoMargen).toEqual([]);
  });
});

describe('producto en la carta sin precio', () => {
  const sinPrecio = [forma({ precio: null }), forma({ presentacionId: 'd', precio: null })];

  it('solo si no tiene ningun precio', () => {
    const algunPrecio = [forma(), forma({ presentacionId: 'd', precio: null })];
    const productos = [
      producto('a', { formas: sinPrecio }),
      producto('b', { formas: algunPrecio }),
    ];
    expect(casos({ productos }).sinPrecio).toEqual([{ id: 'a', nombre: 'Producto a' }]);
  });

  it('un producto oculto no avisa', () => {
    const productos = [producto('a', { formas: sinPrecio, enLaCarta: false })];
    expect(casos({ productos }).sinPrecio).toEqual([]);
  });
});

describe('precio que parece mal tipeado', () => {
  const conPrecios = (...precios: (number | null)[]) =>
    precios.map((precio, i) => producto(`p${i}`, { formas: [forma({ precio })] }));
  const raros = (...precios: (number | null)[]) =>
    casos({ productos: conPrecios(...precios) }).raros;

  it('desde 4 veces menos que lo normal de su categoria, con lo normal', () => {
    expect(raros(120_000, 120_000, 120_000, 30_000)).toEqual([
      { id: 'p3', nombre: 'Producto p3', forma: 'Unidad', precio: 30_000, normal: 120_000 },
    ]);
    expect(raros(120_000, 120_000, 120_000, 30_001)).toEqual([]);
  });

  it('o desde 4 veces mas', () => {
    expect(raros(120_000, 120_000, 120_000, 480_000)).toHaveLength(1);
    expect(raros(120_000, 120_000, 120_000, 479_999)).toEqual([]);
  });

  it('con menos de 4 precios no hay con que comparar', () => {
    expect(raros(120_000, 120_000, 1_000, null)).toEqual([]);
  });

  it('compara dentro de la misma forma', () => {
    const productos = conPrecios(120_000, 120_000, 120_000, 120_000).map((p) => ({
      ...p,
      formas: [...p.formas, forma({ presentacionId: 'docena', precio: 1_200_000 })],
    }));
    expect(casos({ productos }).raros).toEqual([]);
  });
});

describe('categoria visible vacia', () => {
  const categoriasVisibles = [
    { id: 'facturas', nombre: 'Facturas' },
    { id: 'tortas', nombre: 'Tortas' },
  ];

  it('la que no tiene ningun producto en la carta', () => {
    const oculto = producto('b', { categoriaId: 'tortas', enLaCarta: false });
    const productos = [producto('a'), oculto];
    expect(casos({ productos, categoriasVisibles }).vacias).toEqual([
      { id: 'tortas', nombre: 'Tortas' },
    ]);
  });
});
