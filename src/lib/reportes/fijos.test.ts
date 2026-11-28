import { describe, expect, it } from 'vitest';
import { fijosYVariables, notaParaCubrir, textoParaCubrir, ventasParaCubrir } from './fijos';

const M = 100; // un peso, en centavos

describe('ventasParaCubrir', () => {
  it('fijos / (1 − variables / ventas): con $1.000.000, $400.000 y $300.000, $500.000', () => {
    expect(ventasParaCubrir(300_000 * M, 400_000 * M, 1_000_000 * M)).toEqual({
      tipo: 'monto',
      centavos: 500_000 * M,
    });
  });

  it('redondea al centavo', () => {
    // 1 × 3 / (3 − 1) = 1,5
    expect(ventasParaCubrir(1, 1, 3)).toEqual({ tipo: 'monto', centavos: 2 });
  });

  it('con montos grandes no pierde centavos', () => {
    const grande = 9_000_000_000_000;
    // grande × grande / (grande − 1) = grande + 1,000…: queda en grande + 1.
    expect(ventasParaCubrir(grande, 1, grande)).toEqual({ tipo: 'monto', centavos: grande + 1 });
  });

  it('si los variables llegan a las ventas, vender más no alcanza', () => {
    expect(ventasParaCubrir(1, 100, 100)).toEqual({ tipo: 'no_alcanza' });
    expect(ventasParaCubrir(1, 200, 100)).toEqual({ tipo: 'no_alcanza' });
  });

  it('sin ventas o sin fijos no se calcula', () => {
    expect(ventasParaCubrir(100, 0, 0)).toEqual({ tipo: 'sin_calcular' });
    expect(ventasParaCubrir(0, 50, 100)).toEqual({ tipo: 'sin_calcular' });
  });
});

describe('textoParaCubrir', () => {
  it('el monto, o por qué no hay número', () => {
    expect(textoParaCubrir({ tipo: 'monto', centavos: 45455 })).toBe('$454,55');
    expect(textoParaCubrir({ tipo: 'no_alcanza' })).toBe('No alcanza');
    expect(textoParaCubrir({ tipo: 'sin_calcular' })).toBe('Sin calcular');
  });

  it('la nota dice qué cuenta y, si no hay número, por qué', () => {
    expect(notaParaCubrir({ tipo: 'monto', centavos: 1 })).toBe(
      'Vendiendo esto, lo que queda después de los variables paga los fijos del período.',
    );
    expect(notaParaCubrir({ tipo: 'no_alcanza' })).toBe(
      'Con estos gastos variables, vender más no alcanza a cubrir los fijos.',
    );
    expect(notaParaCubrir({ tipo: 'sin_calcular' })).toBe(
      'Hace falta que haya ventas y gastos fijos pagados en el período.',
    );
  });
});

describe('fijosYVariables', () => {
  it('trae fijos, variables, la parte fija y lo que hay que vender; juntos son los gastos', () => {
    const r = fijosYVariables(
      { fijos_centavos: 300_000 * M, variables_centavos: 400_000 * M },
      1_000_000 * M,
    );
    expect(r).toEqual({
      fijosCentavos: 300_000 * M,
      variablesCentavos: 400_000 * M,
      gastosCentavos: 700_000 * M,
      parteFija: 43,
      paraCubrir: { tipo: 'monto', centavos: 500_000 * M },
    });
  });
});
