import { describe, expect, it } from 'vitest';
import { conSuCompra, textoDeProductos } from './resumen';

// Santiago, 2026-11-30 (pedido 205): lo por pagar de una compra decía solo «Compra».
describe('textoDeProductos', () => {
  it('nombra hasta dos artículos y cuenta el resto, sin repetir', () => {
    expect(textoDeProductos(['Harina'])).toBe('Harina');
    expect(textoDeProductos(['Harina', 'Azúcar', 'Harina'])).toBe('Harina y Azúcar');
    expect(textoDeProductos(['Harina', 'Azúcar', 'Leche', 'Huevos'])).toBe(
      'Harina, Azúcar y 2 más',
    );
    expect(textoDeProductos([])).toBe('');
  });
});

describe('conSuCompra', () => {
  const pendiente = (id: string, compra_id: string | null, descripcion: string | null) => ({
    id,
    compra_id,
    descripcion,
  });
  const COMPRAS = new Map([
    ['c1', { proveedor: 'Molino', factura: null, insumos: ['Harina', 'Azúcar', 'Sal'] }],
    ['c2', { proveedor: 'Granja', factura: 'A-1', insumos: ['Huevos'] }],
  ]);

  it('dice a quién se le compró, y debajo qué y con qué factura', () => {
    const [sinFactura, conFactura] = conSuCompra(
      [pendiente('p1', 'c1', 'Compra'), pendiente('p2', 'c2', 'Compra A-1')],
      COMPRAS,
    );
    expect(sinFactura).toMatchObject({
      descripcion: 'Compra a Molino',
      productos: 'Harina, Azúcar y 1 más',
    });
    expect(conFactura).toMatchObject({
      descripcion: 'Compra a Granja',
      productos: 'Factura A-1 · Huevos',
    });
  });

  it('lo que no es de una compra queda como estaba', () => {
    const luz = pendiente('p3', null, 'Luz');
    expect(conSuCompra([luz], COMPRAS)).toEqual([luz]);
  });
});
