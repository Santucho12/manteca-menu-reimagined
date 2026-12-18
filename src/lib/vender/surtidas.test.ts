import { describe, expect, it } from 'vitest';
import { catalogoDeFilas, type FilaDelCatalogo } from './catalogo';
import { esquemaVentaDelMostrador, ventaDelMostradorParaLaBase, ventaDelTicket } from './esquemas';
import { surtidasDe } from './surtidas';

// Facturas surtidas (pedido 102): se cobra la cantidad sin elegir cuáles. Desde el pedido 226
// (Santiago, 2026-12-17) se muestran siempre, en lugar de las facturas una por una, y no se arman.
const U = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const fila = (
  producto: number,
  pres: number,
  nombre: string,
  unidades: number,
  precio: number,
): FilaDelCatalogo => ({
  categoria_id: 'f',
  categoria: 'Facturas',
  producto_id: U(producto),
  producto: `Factura ${producto}`,
  presentacion_id: U(pres),
  presentacion: nombre,
  precio_centavos: precio,
  unidades,
  gramos: null,
  compartido: true,
});
const CATALOGO = catalogoDeFilas([
  fila(1, 5, 'Docena', 12, 2000000),
  fila(1, 6, 'Unidad', 1, 300000),
  fila(2, 5, 'Docena', 12, 2000000),
  fila(2, 6, 'Unidad', 1, 300000),
]);

describe('Surtidas en el catálogo (pedido 226)', () => {
  it('la categoría con precio para todos es una sola tarjeta, con su nombre y sus formas', () => {
    expect(CATALOGO[0]!.productos.map((p) => p.nombre)).toEqual(['Facturas']);
    expect(CATALOGO[0]!.productos[0]!.formas.map((f) => [f.presentacion, f.surtida])).toEqual([
      ['Docena', true],
      ['Unidad', true],
    ]);
  });

  it('en la cuenta, cada forma dice que son de la categoría, surtidas', () => {
    expect(CATALOGO[0]!.productos[0]!.formas[0]!.nombre).toBe('Facturas surtidas');
  });

  it('un producto con una forma de precio propio sigue, solo con esa forma', () => {
    const conPropio = catalogoDeFilas([
      fila(1, 5, 'Docena', 12, 2000000),
      fila(2, 5, 'Docena', 12, 2000000),
      { ...fila(2, 7, 'Bandeja', 6, 900000), compartido: false },
    ]);
    expect(conPropio[0]!.productos.map((p) => p.nombre)).toEqual(['Facturas', 'Factura 2']);
    expect(conPropio[0]!.productos[1]!.formas.map((f) => f.presentacion)).toEqual(['Bandeja']);
  });

  it('una categoría sin precio para todos queda como siempre', () => {
    const cafe = catalogoDeFilas([{ ...fila(1, 5, 'Grande', 0, 350000), compartido: false }]);
    expect(cafe[0]!.productos.map((p) => p.nombre)).toEqual(['Factura 1']);
  });

  it('una surtida va a la base sin producto, marcada como surtida', () => {
    const docena = surtidasDe(CATALOGO[0]!)!.formas[0]!;
    const venta = esquemaVentaDelMostrador.parse({
      clave: U(9),
      ...ventaDelTicket([{ ...docena, cantidad: 1 }], [{ medio: 'qr', montoCentavos: 2000000 }]),
    });
    expect(ventaDelMostradorParaLaBase(venta).renglones[0]).toEqual({
      surtida: true,
      presentacion_id: U(5),
      cantidad: 1,
      precio_centavos: 2000000,
    });
  });
});
