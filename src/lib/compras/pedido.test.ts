import { describe, expect, it } from 'vitest';
import type { FormaParaComprar } from './formas';
import { inicialDelPedido, textoDelEstimado, totalEstimado } from './pedido';

const forma = (id: string, cambios: Partial<FormaParaComprar> = {}): FormaParaComprar => ({
  id,
  proveedorId: 'p1',
  insumo: 'Harina',
  unidad: 'g',
  comoSeCompra: 'Bolsa',
  contenido: 25_000,
  ultimoPrecioCentavos: null,
  referenciaCentavos: 1_000_000,
  ...cambios,
});

// El total estimado y cambiar un pedido (Santiago, 2026-11-26, pedido 124).
describe('totalEstimado', () => {
  const formas = [
    forma('a', { ultimoPrecioCentavos: 1_200_000 }),
    forma('b'),
    forma('c', { referenciaCentavos: null }),
    forma('a', { proveedorId: 'otro', ultimoPrecioCentavos: 9_900_000 }),
  ];

  it('cantidad por el ultimo precio o, si no hay, el de referencia, de ese proveedor', () => {
    const renglones = [
      { formaId: 'a', cantidad: '2' },
      { formaId: 'b', cantidad: '1,5' },
    ];
    expect(totalEstimado(renglones, formas, 'p1')).toEqual({ centavos: 3_900_000, sinPrecio: 0 });
  });

  it('cuenta los que no tienen precio y saltea lo que todavia no se eligio o no se lee', () => {
    const renglones = [
      { formaId: 'c', cantidad: '3' },
      { formaId: '', cantidad: '1' },
      { formaId: 'b', cantidad: 'x' },
    ];
    expect(totalEstimado(renglones, formas, 'p1')).toEqual({ centavos: 0, sinPrecio: 1 });
  });
});

describe('inicialDelPedido', () => {
  it('vacio, o con lo pedido para cambiarlo', () => {
    expect(inicialDelPedido('p1', null)).toEqual({ proveedorId: 'p1', renglones: [] });
    const renglones = [
      { formaId: 'a', cantidadPedida: 1.5 },
      { formaId: 'b', cantidadPedida: null },
    ];
    expect(inicialDelPedido('p1', { renglones })).toEqual({
      proveedorId: 'p1',
      renglones: [
        { formaId: 'a', cantidad: '1,5' },
        { formaId: 'b', cantidad: '' },
      ],
    });
  });
});

describe('textoDelEstimado', () => {
  it('dice el total y lo que quedo afuera por no tener precio', () => {
    const texto = (centavos: number, sinPrecio: number) =>
      textoDelEstimado({ centavos, sinPrecio });
    expect(texto(0, 0)).toBeNull();
    expect(texto(3_900_000, 0)).toBe('Total estimado: $39.000,00');
    expect(texto(3_900_000, 1)).toBe(
      'Total estimado: $39.000,00, sin contar 1 artículo sin precio',
    );
    expect(texto(3_900_000, 2)).toBe(
      'Total estimado: $39.000,00, sin contar 2 artículos sin precio',
    );
    expect(texto(0, 2)).toBe('No hay precios cargados para estimar el total');
  });
});
