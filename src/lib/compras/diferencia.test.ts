import { describe, expect, it } from 'vitest';
import {
  resumenPorPagar,
  saldoAlEditar,
  diferenciaValida,
  faltaElegirQuePaso,
  lineasDelPago,
  notaDeLoPorPagar,
  opcionesDeLaDiferencia,
  saldoDeLaCompra,
  textoDeLaDiferencia,
} from './diferencia';

// Editar lo que vino (Santiago, 2026-11-30, pedido 190): lo pagado no cambia solo; la diferencia
// con lo que vino se nombra.

describe('el saldo de una compra', () => {
  it('es lo pagado, más lo pagado aparte, menos lo que vino', () => {
    expect(saldoDeLaCompra({ pagadoCentavos: 18_000, valorCentavos: 9_000 })).toBe(9_000);
    expect(
      saldoDeLaCompra({ pagadoCentavos: 9_000, aparteCentavos: 9_000, valorCentavos: 27_000 }),
    ).toBe(-9_000);
  });
});

describe('qué se puede elegir con la diferencia', () => {
  const valores = (saldo: number, deCaja = false) =>
    opcionesDeLaDiferencia(saldo, deCaja).map((o) => o.valor);

  it('si vino de menos: me deben, me devolvieron el dinero o no lo recupero', () => {
    // Santiago, 2026-12-10: lo pagado de más se resuelve solo con una nota de crédito.
    expect(valores(500)).toEqual(['nota_de_credito']);
  });

  // Santiago, 2026-11-30 (pedido 197).
  it('dicen que te pueden deber dinero o mercadería', () => {
    expect(opcionesDeLaDiferencia(500, false).map((o) => o.texto)).toEqual([
      'Me dieron una nota de crédito',
    ]);
    const lineas = lineasDelPago({
      valorCentavos: 9_000,
      pagadoCentavos: 18_000,
      aparte: [],
      diferencia: 'a_favor',
    });
    expect(lineas.at(-1)!.detalle).toBe(
      'Pagaste más de lo que vino: queda hasta que lo traigan o te devuelvan el dinero.',
    );
  });

  it('si vino de más: lo pago después o ya se lo pagué', () => {
    expect(valores(-500)).toEqual(['por_pagar', 'pagada']);
  });

  it('lo que pagó la caja no se corrige desde acá', () => {
    expect(valores(500, true)).toEqual(['nota_de_credito']);
    expect(valores(-500, true)).toEqual(['por_pagar']);
  });

  it('si da lo mismo, no hay nada que elegir', () => {
    expect(valores(0)).toEqual([]);
  });
});

describe('cómo se cuenta la diferencia', () => {
  it('dice cuánto y para qué lado', () => {
    expect(textoDeLaDiferencia(9_000)).toBe('Pagaste $90,00 más de lo que vino.');
    expect(textoDeLaDiferencia(-9_000)).toBe('Vino $90,00 más de lo que pagaste.');
  });
});

describe('lo pagado, debajo de lo que vino', () => {
  const base = { valorCentavos: 9_000, pagadoCentavos: 9_000, aparte: [], diferencia: null };

  it('si da lo mismo, no agrega nada', () => {
    expect(lineasDelPago(base)).toEqual([]);
  });

  it('a favor: lo pagado y lo que te deben', () => {
    const lineas = lineasDelPago({ ...base, pagadoCentavos: 18_000, diferencia: 'a_favor' });
    expect(lineas.map((l) => [l.titulo, l.montoCentavos])).toEqual([
      ['Pagaste', 18_000],
      ['Te deben', 9_000],
    ]);
  });

  it('pérdida: lo pagado y lo que no se recupera', () => {
    const lineas = lineasDelPago({ ...base, pagadoCentavos: 12_000, diferencia: 'perdida' });
    expect(lineas.at(-1)).toMatchObject({ titulo: 'Pérdida', montoCentavos: 3_000 });
  });

  it('lo que quedó por pagar aparte, pagado o con su vencimiento', () => {
    const aparte = [
      { montoCentavos: 2_000, pagado: true, vencimiento: '2026-12-01' },
      { montoCentavos: 1_000, pagado: false, vencimiento: '2026-12-05' },
    ];
    const lineas = lineasDelPago({ ...base, valorCentavos: 12_000, aparte });
    expect(lineas.map((l) => [l.titulo, l.detalle])).toEqual([
      ['Pagaste', 'Lo que salió al pagarla.'],
      ['Pagado aparte', 'Lo que vino de más.'],
      ['Queda por pagar', 'Vence el 05/12/2026.'],
    ]);
  });

  it('si nadie dijo qué pasó, lo avisa', () => {
    const lineas = lineasDelPago({ ...base, pagadoCentavos: 10_000 });
    expect(lineas.at(-1)).toMatchObject({ titulo: 'Sin resolver', montoCentavos: 1_000 });
  });
});

describe('lo elegido tiene que valer para la diferencia de ahora', () => {
  const aFavor = { como: 'nota_de_credito' as const, vencimiento: '' };

  it('si sigue para el mismo lado, queda', () => {
    expect(diferenciaValida(aFavor, 500, false)).toEqual(aFavor);
  });

  it('si cambió de lado, da lo mismo o no vale para la caja, se borra', () => {
    const vacia = { como: '', vencimiento: '' };
    expect(diferenciaValida(aFavor, -500, false)).toEqual(vacia);
    expect(diferenciaValida(aFavor, 0, false)).toEqual(vacia);
    expect(diferenciaValida({ como: 'devuelta', vencimiento: '' }, 500, true)).toEqual(vacia);
  });
});

// Pedido 196: con diferencia y sin decir qué pasó, no se guarda.
describe('faltaElegirQuePaso', () => {
  const nada = { como: '' as const, vencimiento: '' };

  it('sin diferencia no hace falta elegir', () => {
    expect(faltaElegirQuePaso(nada, 0, false)).toBe(false);
  });

  it('con diferencia, hace falta una opción que valga para ese lado', () => {
    expect(faltaElegirQuePaso(nada, 5_000, false)).toBe(true);
    expect(faltaElegirQuePaso({ como: 'nota_de_credito', vencimiento: '' }, 5_000, false)).toBe(
      false,
    );
    expect(faltaElegirQuePaso({ como: 'por_pagar', vencimiento: '' }, 5_000, false)).toBe(true);
  });

  it('lo que pagó la caja no se devuelve desde acá: esa opción no cuenta', () => {
    expect(faltaElegirQuePaso({ como: 'devuelta', vencimiento: '' }, 5_000, true)).toBe(true);
  });
});

describe('nota de crédito (pedido 220)', () => {
  it('lo que vino de menos se puede resolver con una nota de crédito, aun de la caja', () => {
    const valores = (deCaja: boolean) => opcionesDeLaDiferencia(500, deCaja).map((o) => o.valor);
    expect(valores(false)).toContain('nota_de_credito');
    expect(valores(true)).toContain('nota_de_credito');
    expect(opcionesDeLaDiferencia(500, false)).toContainEqual({
      valor: 'nota_de_credito',
      texto: 'Me dieron una nota de crédito',
    });
  });
});

describe('la diferencia al editar una compra por pagar (pedido 229)', () => {
  const porPagar = {
    pagada: false,
    pagadoCentavos: 0,
    aparteCentavos: 0,
    facturadoCentavos: 20_000_000,
  };

  it('si vino menos, pregunta por lo que falta', () => {
    expect(saldoAlEditar(porPagar, 12_000_000)).toBe(8_000_000);
  });

  it('si vino más, no pregunta: lo que se debe sube', () => {
    expect(saldoAlEditar(porPagar, 25_000_000)).toBe(0);
  });

  it('pagada, es lo pagado menos lo que vino', () => {
    const pagada = { ...porPagar, pagada: true, pagadoCentavos: 20_000_000 };
    expect(saldoAlEditar(pagada, 25_000_000)).toBe(-5_000_000);
  });
});

describe('el texto de la diferencia por pagar (pedido 229)', () => {
  it('habla de la factura, no de lo pagado', () => {
    expect(textoDeLaDiferencia(8_000_000, false)).toBe(
      'La factura dice $80.000,00 más de lo que vino.',
    );
  });
});

describe('el resumen de una compra por pagar al editarla (pedido 229)', () => {
  it('vino menos: se sigue debiendo la factura', () => {
    expect(resumenPorPagar(20_000_000, 8_000_000)).toBe(
      'Le seguís debiendo $200.000,00, lo que dice la factura. La diferencia queda a tu favor.',
    );
  });

  it('vino igual o más: lo que se debe pasa a ser lo que vino', () => {
    expect(resumenPorPagar(20_000_000, 0)).toBe('Lo que queda por pagar pasa a ser este total.');
  });
});

// Con su nota de crédito se debe la factura, no lo que vino (Santiago, 2026-12-19, pedido 233).
describe('lo que se debe, en la ficha de lo por pagar de una compra', () => {
  it('si vino lo que dice la factura, es el total', () => {
    expect(notaDeLoPorPagar(15_000_000, 15_000_000)).toBe('Total $150.000,00: es lo que se debe.');
  });

  it('con la diferencia a favor, es la factura', () => {
    expect(notaDeLoPorPagar(15_000_000, 20_000_000)).toBe(
      'Vino por $150.000,00 y se debe la factura, $200.000,00: la diferencia quedó a tu favor.',
    );
  });
});

describe('por pagar y vino menos: pagar solo lo que vino (pedido 230)', () => {
  it('ofrece pagar solo lo que vino o la nota de crédito', () => {
    expect(opcionesDeLaDiferencia(500, false, false)).toEqual([
      { valor: 'pago_menos', texto: 'Le pago solo lo que vino' },
      { valor: 'nota_de_credito', texto: 'Me dieron una nota de crédito' },
    ]);
  });

  it('pagada, no ofrece pagar menos', () => {
    expect(opcionesDeLaDiferencia(500, false).map((o) => o.valor)).not.toContain('pago_menos');
  });

  it('el resumen dice que se debe lo que vino', () => {
    expect(resumenPorPagar(20_000_000, 8_000_000, 'pago_menos')).toBe(
      'Lo que queda por pagar pasa a ser este total.',
    );
  });
});
