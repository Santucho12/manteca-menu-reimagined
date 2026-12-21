import { describe, expect, it } from 'vitest';
import { ofertaDe, ofertasDeLaCuenta } from './ofertas';

// Los precios de la carta el 21/12: 5 facturas salían $17.500 y 6, $14.000 (punto 19, pedido 239).
const PAQUETES = [
  { unidades: 12, precioCentavos: 2200000 },
  { unidades: 6, precioCentavos: 1400000 },
  { unidades: 1, precioCentavos: 350000 },
];

describe('ofertaDe', () => {
  it.each([
    [5, 1750000, { faltan: 1, seriaCentavos: 1400000 }],
    [9, 2450000, { faltan: 3, seriaCentavos: 2200000 }],
    [11, 3150000, { faltan: 1, seriaCentavos: 2200000 }],
    [17, 3950000, { faltan: 1, seriaCentavos: 3600000 }],
  ])('con %i facturas a %i, conviene sumar', (unidades, hoy, oferta) => {
    expect(ofertaDe(unidades, hoy, PAQUETES)).toEqual(oferta);
  });

  it.each([
    [1, 350000],
    [4, 1400000],
    [6, 1400000],
    [12, 2200000],
  ])('con %i a %i no hay nada mejor', (unidades, hoy) => {
    expect(ofertaDe(unidades, hoy, PAQUETES)).toBeNull();
  });

  it('sin paquetes no hay oferta', () => {
    expect(ofertaDe(5, 1750000, [])).toBeNull();
  });
});

describe('ofertasDeLaCuenta', () => {
  const unidad = {
    productoId: 'surtidas:f',
    presentacionId: 'u',
    nombre: 'Facturas surtidas',
    presentacion: 'Unidad',
    precioCentavos: 350000,
    categoriaId: 'f',
    unidades: 1,
    compartido: true,
    surtida: true,
  };

  it('dice cuántas más y cuánto se pagaría', () => {
    expect(ofertasDeLaCuenta([{ ...unidad, cantidad: 5 }], { f: PAQUETES })).toEqual([
      'Con 1 más pagás $14.000,00 en vez de $17.500,00.',
    ]);
  });

  it('lo de precio a mano no cuenta', () => {
    const aMano = { ...unidad, cantidad: 5, precioEspecial: 300000 };
    expect(ofertasDeLaCuenta([aMano], { f: PAQUETES })).toEqual([]);
  });
});
