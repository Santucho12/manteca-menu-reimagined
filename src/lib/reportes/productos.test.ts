import { describe, expect, it } from 'vitest';
import type { GananciaLeida } from './ganancia';
import { categoriasConGanancia, productosConGanancia, totalesDeProductos } from './productos';
import type { RenglonDeProducto, VentaDeCategoria } from './ventas';

const RENGLONES: RenglonDeProducto[] = [
  {
    producto_id: 'a',
    producto: 'Medialuna',
    categoria_id: 'fac',
    categoria: 'Facturas',
    presentacion: 'Unidad',
    cantidad: 10,
    monto_centavos: 100000,
  },
  {
    producto_id: 'a',
    producto: 'Medialuna',
    categoria_id: 'fac',
    categoria: 'Facturas',
    presentacion: 'Docena',
    cantidad: 2,
    monto_centavos: 200000,
  },
  {
    producto_id: 'b',
    producto: 'Café',
    categoria_id: 'caf',
    categoria: 'Café',
    presentacion: 'Chico',
    cantidad: 5,
    monto_centavos: 150000,
  },
  {
    producto_id: null,
    producto: 'Fudo X',
    categoria_id: null,
    categoria: null,
    presentacion: '',
    cantidad: 1,
    monto_centavos: 50000,
  },
];
const GANANCIA: GananciaLeida[] = [
  {
    producto_id: 'a',
    producto: 'Medialuna',
    unidades: 12,
    ventas_centavos: 300000,
    costo_centavos: 100000,
    ganancia_centavos: 200000,
    sin_costo: 0,
  },
  {
    producto_id: 'b',
    producto: 'Café',
    unidades: 5,
    ventas_centavos: 150000,
    costo_centavos: 0,
    ganancia_centavos: 0,
    sin_costo: 2,
  },
  {
    producto_id: null,
    producto: 'Fudo X',
    unidades: 1,
    ventas_centavos: 50000,
    costo_centavos: 0,
    ganancia_centavos: 0,
    sin_costo: 1,
  },
];
const CATEGORIAS: VentaDeCategoria[] = [
  { categoria_id: 'fac', categoria: 'Facturas', ventas: 3, monto_centavos: 300000 },
  { categoria_id: 'caf', categoria: 'Café', ventas: 5, monto_centavos: 150000 },
  { categoria_id: null, categoria: 'Sin vincular', ventas: 1, monto_centavos: 50000 },
];
const suma = (filas: { ventasCentavos: number }[]) =>
  filas.reduce((s, f) => s + f.ventasCentavos, 0);

describe('productosConGanancia', () => {
  it('cada producto con lo vendido de cada forma, su costo y lo que deja; sin vincular al final', () => {
    const filas = productosConGanancia(RENGLONES, GANANCIA);
    expect(filas[0]).toEqual({
      clave: 'a',
      nombre: 'Medialuna',
      presentaciones: [
        { nombre: 'Docena', cantidad: 2, montoCentavos: 200000 },
        { nombre: 'Unidad', cantidad: 10, montoCentavos: 100000 },
      ],
      ventasCentavos: 300000,
      costoCentavos: 100000,
      gananciaCentavos: 200000,
      porcentaje: expect.closeTo(66.67, 2),
      sinCosto: 0,
    });
    expect(filas[1]).toMatchObject({ clave: 'b', porcentaje: null, sinCosto: 2 });
    expect(filas[2]).toMatchObject({ clave: 'sin-vincular', nombre: 'Sin vincular', sinCosto: 1 });
    expect(suma(filas)).toBe(500000);
  });

  it('un producto vendido sin fila de ganancia queda sin costo', () => {
    const [fila] = productosConGanancia(RENGLONES.slice(0, 1), []);
    expect(fila).toMatchObject({ ventasCentavos: 100000, costoCentavos: 0, porcentaje: null });
  });
});

describe('totalesDeProductos', () => {
  it('suma ventas, costo, ganancia y lo que no tiene costo', () => {
    expect(totalesDeProductos(productosConGanancia(RENGLONES, GANANCIA))).toEqual({
      ventasCentavos: 500000,
      costoCentavos: 100000,
      gananciaCentavos: 200000,
      sinCosto: 3,
    });
  });
});

describe('categoriasConGanancia', () => {
  it('suma el costo y la ganancia de sus productos, con las ventas que la incluyen', () => {
    const filas = categoriasConGanancia(RENGLONES, GANANCIA, CATEGORIAS);
    expect(filas[0]).toEqual({
      clave: 'fac',
      nombre: 'Facturas',
      ventas: 3,
      ventasCentavos: 300000,
      costoCentavos: 100000,
      gananciaCentavos: 200000,
      porcentaje: expect.closeTo(66.67, 2),
      sinCosto: 0,
    });
    expect(filas[1]).toMatchObject({ clave: 'caf', sinCosto: 2, porcentaje: null });
    expect(filas[2]).toMatchObject({ clave: 'sin-vincular', sinCosto: 1 });
    expect(suma(filas)).toBe(suma(productosConGanancia(RENGLONES, GANANCIA)));
  });
});
