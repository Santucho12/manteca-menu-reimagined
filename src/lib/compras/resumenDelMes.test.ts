import { describe, expect, it } from 'vitest';
import { resumenDelMes } from './resumenDelMes';

const HOY = '2026-11-20';
const compra = (proveedor: string, total: number, extra: Record<string, unknown> = {}) => ({
  proveedor,
  total_centavos: total,
  anulado: false,
  pagada: true,
  vencimiento: null as string | null,
  faltan: [] as { montoCentavos: number; vencimiento: string }[],
  ...extra,
});

describe('resumenDelMes', () => {
  it('suma lo comprado, lo pagado y lo por pagar, sin lo anulado', () => {
    const r = resumenDelMes(
      [
        compra('A', 1000),
        compra('B', 500, { pagada: false, vencimiento: '2026-11-25' }),
        compra('C', 9999, { anulado: true }),
      ],
      HOY,
    );
    expect(r).toEqual({
      compradoCentavos: 1500,
      pagadoCentavos: 1000,
      porPagarCentavos: 500,
      vencidoCentavos: 0,
      cantidad: 2,
    });
  });

  it('separa lo vencido de lo por pagar', () => {
    const r = resumenDelMes([compra('A', 700, { pagada: false, vencimiento: '2026-11-19' })], HOY);
    expect(r.porPagarCentavos).toBe(700);
    expect(r.vencidoCentavos).toBe(700);
  });

  // Pedido 237: lo que falta de una compra pagada en parte se debe, como en Próximos pagos.
  it('lo que falta de una pagada en parte suma en Por pagar, o en Vencido si venció', () => {
    const faltan = [
      { montoCentavos: 300, vencimiento: '2026-11-25' },
      { montoCentavos: 100, vencimiento: '2026-11-19' },
    ];
    const r = resumenDelMes([compra('A', 1000, { faltan })], HOY);
    expect(r).toEqual({
      compradoCentavos: 1000,
      pagadoCentavos: 600,
      porPagarCentavos: 400,
      vencidoCentavos: 100,
      cantidad: 1,
    });
  });
});
