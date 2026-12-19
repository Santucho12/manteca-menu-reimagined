import { describe, expect, it } from 'vitest';
import {
  avisoDeSuNota,
  NO_PAGA_LA_SUYA,
  saldoDeLaDeuda,
  saldoParaUsar,
  soloLaSuya,
} from './saldoDeLaDeuda';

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

// Santiago, 2026-12-19 (pedido 233): la nota de crédito de una compra no paga esa misma compra.
describe('lo que se puede usar del saldo en lo tildado', () => {
  const suya = { montoCentavos: 20_000_000, saldoUsableCentavos: 0 };
  const otra = { montoCentavos: 10_000_000, saldoUsableCentavos: 5_000_000 };

  it('la compra de la nota no lo usa; las otras, sí', () => {
    expect(saldoParaUsar([suya], 20_000_000, 5_000_000)).toBe(0);
    expect(saldoParaUsar([suya, otra], 30_000_000, 5_000_000)).toBe(5_000_000);
  });

  it('si lo tildado es solo la compra de la nota, se dice en lugar de ofrecerlo', () => {
    expect(soloLaSuya([suya])).toBe(true);
    expect(soloLaSuya([suya, otra])).toBe(false);
    expect(soloLaSuya([])).toBe(false);
    expect(avisoDeSuNota(5_000_000)).toBe(
      'Tenés $50.000,00 a favor por la nota de crédito de esta compra. No se usa acá: queda para las otras compras de este proveedor.',
    );
  });

  it('cuenta lo que se paga de cada una, de la más vieja a la más nueva', () => {
    expect(saldoParaUsar([suya, otra], 22_000_000, 5_000_000)).toBe(2_000_000);
    expect(saldoParaUsar([suya, otra], 15_000_000, 5_000_000)).toBe(0);
  });

  it('entre todas no pasa lo que tiene', () => {
    expect(saldoParaUsar([otra, otra, otra], 30_000_000, 5_000_000)).toBe(5_000_000);
  });

  it('si usás más de lo que se puede acá, dice hasta cuánto y por qué', () => {
    expect(saldoDeLaDeuda(5_000_000, 22_000_000, 5_000_000, 2_000_000)).toEqual({
      texto: null,
      error:
        'Acá podés usar hasta $20.000,00 del saldo a favor: la nota de crédito de una compra no se usa para pagar esa misma compra.',
    });
    expect(saldoDeLaDeuda(5_000_000, 20_000_000, 5_000_000, 0).error).toBe(NO_PAGA_LA_SUYA);
  });
});
