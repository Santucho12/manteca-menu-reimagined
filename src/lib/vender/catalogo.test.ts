import { describe, expect, it } from 'vitest';
import {
  catalogoDeFilas,
  loQueSalio,
  preciosAlDia,
  productosQueCoinciden,
  type FilaDelCatalogo,
} from './catalogo';

const fila = (
  categoria: string,
  producto: string,
  presentacion: string,
  precio: number,
): FilaDelCatalogo => ({
  categoria_id: `c-${categoria}`,
  categoria,
  producto_id: `p-${producto}`,
  producto,
  presentacion_id: `f-${producto}-${presentacion}`,
  presentacion,
  precio_centavos: precio,
});

describe('catalogoDeFilas', () => {
  it('junta las formas de venta de cada producto y los productos de cada categoría, en orden', () => {
    const catalogo = catalogoDeFilas([
      fila('Facturas', 'Medialuna', 'Docena', 1800000),
      fila('Facturas', 'Medialuna', 'Unidad', 200000),
      fila('Facturas', 'Vigilante', 'Unidad', 220000),
      fila('Cafetería', 'Café', 'Grande', 350000),
    ]);
    expect(catalogo.map((c) => c.nombre)).toEqual(['Facturas', 'Cafetería']);
    expect(catalogo[0]!.productos.map((p) => p.nombre)).toEqual(['Medialuna', 'Vigilante']);
    expect(catalogo[0]!.productos[0]!.formas).toMatchObject([
      {
        productoId: 'p-Medialuna',
        presentacionId: 'f-Medialuna-Docena',
        nombre: 'Medialuna',
        presentacion: 'Docena',
        precioCentavos: 1800000,
      },
      {
        productoId: 'p-Medialuna',
        presentacionId: 'f-Medialuna-Unidad',
        nombre: 'Medialuna',
        presentacion: 'Unidad',
        precioCentavos: 200000,
      },
    ]);
  });

  it('sin filas no hay categorías', () => {
    expect(catalogoDeFilas([])).toEqual([]);
  });
});

describe('preciosAlDia', () => {
  const catalogo = catalogoDeFilas([
    fila('Facturas', 'Medialuna', 'Docena', 1900000),
    fila('Facturas', 'Medialuna', 'Unidad', 200000),
  ]);
  const enElTicket = (presentacion: string, precio: number, cantidad = 1) => ({
    productoId: 'p-Medialuna',
    presentacionId: `f-Medialuna-${presentacion}`,
    nombre: 'Medialuna',
    presentacion,
    precioCentavos: precio,
    cantidad,
  });

  it('cada renglón toma el precio que tiene hoy el catálogo, con su cantidad', () => {
    expect(preciosAlDia([enElTicket('Docena', 1800000, 2)], catalogo)).toEqual([
      enElTicket('Docena', 1900000, 2),
    ]);
  });

  it('lo que ya no se vende sale del ticket', () => {
    expect(preciosAlDia([enElTicket('Media docena', 1000000)], catalogo)).toEqual([]);
  });

  it('dice el nombre de lo que salió (pedido 239)', () => {
    const ticket = [enElTicket('Media docena', 1000000), enElTicket('Docena', 1900000)];
    expect(loQueSalio(ticket, catalogo)).toEqual(['Medialuna · Media docena']);
    expect(loQueSalio([enElTicket('Docena', 1900000)], catalogo)).toEqual([]);
  });
});

describe('productosQueCoinciden', () => {
  const catalogo = catalogoDeFilas([
    fila('Facturas', 'Medialuna', 'Docena', 1900000),
    fila('Cafetería', 'Café con leche', 'Grande', 350000),
  ]);

  it('encuentra «Café» aunque se escriba sin tilde ni mayúscula, con el lugar de su categoría', () => {
    const hallados = productosQueCoinciden(catalogo, ' cafe ');
    expect(hallados.map(({ producto, lugar }) => [producto.nombre, lugar])).toEqual([
      ['Café con leche', 1],
    ]);
  });

  it('lo que no está no aparece', () => {
    expect(productosQueCoinciden(catalogo, 'budín')).toEqual([]);
  });
});
