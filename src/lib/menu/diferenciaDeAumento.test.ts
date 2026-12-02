import { describe, expect, it } from 'vitest';
import { diferenciaDeAumento } from './diferenciaDeAumento';

// Pedido 126: al bajar precios la tabla mostraba «+-$100» en verde.
describe('diferenciaDeAumento', () => {
  it('un precio que sube va con más y en verde', () => {
    expect(diferenciaDeAumento({ montoCentavos: 100000, nuevoCentavos: 110000 })).toEqual({
      texto: '+$100',
      tono: 'bien',
    });
  });

  it('un precio que baja va con menos, sin el más y en otro color', () => {
    expect(diferenciaDeAumento({ montoCentavos: 110000, nuevoCentavos: 100000 })).toEqual({
      texto: '-$100',
      tono: 'azul',
    });
  });

  it('un precio que el redondeo deja igual no se pinta', () => {
    expect(diferenciaDeAumento({ montoCentavos: 100000, nuevoCentavos: 100000 })).toEqual({
      texto: '$0',
      tono: 'apagado',
    });
  });
});
