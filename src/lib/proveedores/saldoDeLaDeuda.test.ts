import { describe, expect, it } from 'vitest';
import { saldoDeLaDeuda } from './saldoDeLaDeuda';

describe('el saldo a favor al pagar la deuda (pedido 228)', () => {
  it('dice cuánto sale del saldo y cuánto ponés', () => {
    expect(saldoDeLaDeuda(2_000_000, 35_000_000, 5_000_000)).toEqual({
      texto: 'Usás $20.000,00 del saldo a favor y ponés $330.000,00.',
      error: null,
    });
  });

  it('sin usar saldo no dice nada', () => {
    expect(saldoDeLaDeuda(0, 35_000_000, 5_000_000)).toEqual({ texto: null, error: null });
  });

  it('no se usa más saldo del que tiene', () => {
    expect(saldoDeLaDeuda(6_000_000, 35_000_000, 5_000_000).error).toBe(
      'Tiene $50.000,00 a favor: no podés usar más.',
    );
  });

  it('no se usa más saldo de lo que pagás', () => {
    expect(saldoDeLaDeuda(4_000_000, 3_000_000, 5_000_000).error).toBe(
      'El saldo que usás no puede pasar lo que pagás.',
    );
  });
});
