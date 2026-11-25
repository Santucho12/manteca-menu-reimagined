import { describe, expect, it } from 'vitest';
import { claveDePrecio, precioQueSeVe, textoDelPrecio } from './precios';

describe('precioQueSeVe: lo que se le paga a un proveedor por una forma de compra', () => {
  it('con una compra, el de la ultima compra reemplaza al de referencia', () => {
    const ultimo = { precioCentavos: 650_000, fecha: '2026-11-12', compraId: 'c1' };
    expect(precioQueSeVe(620_000, ultimo)).toEqual({
      centavos: 650_000,
      origen: 'compra',
      fecha: '2026-11-12',
      compraId: 'c1',
    });
  });

  it('sin compras, el de referencia', () => {
    expect(precioQueSeVe(620_000, undefined)).toEqual({
      centavos: 620_000,
      origen: 'referencia',
      fecha: null,
      compraId: null,
    });
  });

  it('sin ninguno de los dos, sin precio', () => {
    expect(precioQueSeVe(null, undefined)).toMatchObject({ centavos: null, origen: null });
  });
});

describe('textoDelPrecio', () => {
  it('dice de que compra sale', () => {
    const precio = precioQueSeVe(null, { precioCentavos: 1, fecha: '2026-11-12', compraId: 'c' });
    expect(textoDelPrecio(precio)).toBe('De la compra del 12/11');
  });

  it('o que es el de referencia, o que no tiene', () => {
    expect(textoDelPrecio(precioQueSeVe(1, undefined))).toBe('Precio de referencia');
    expect(textoDelPrecio(precioQueSeVe(null, undefined))).toBe('Sin precio');
  });
});

describe('claveDePrecio', () => {
  it('es por forma y por proveedor: el mismo maple cuesta distinto en cada uno', () => {
    expect(claveDePrecio('forma', 'a')).not.toBe(claveDePrecio('forma', 'b'));
  });
});
