import { describe, expect, it } from 'vitest';
import {
  detalleDelGasto,
  fechaCorta,
  marcasDelGasto,
  nombreDelGasto,
  pildoraDelSaldo,
  saldoUsadoDelGasto,
  tonoDeLaMarca,
  vaPintadoDeMercaderia,
} from './filas';

const base = {
  descripcion: null,
  categoria: 'Mercadería',
  proveedor: null,
  medio_de_pago: 'transferencia' as const,
};

describe('nombreDelGasto', () => {
  it('la descripción, o la categoría si no tiene', () => {
    expect(nombreDelGasto({ ...base, descripcion: 'Harina' })).toBe('Harina');
    expect(nombreDelGasto(base)).toBe('Mercadería');
  });
});

describe('detalleDelGasto', () => {
  it('suma el número de factura, si lo tiene (pedido 219)', () => {
    expect(detalleDelGasto({ ...base, comprobante: 'A-0001-123' })).toBe(
      'Transferencia · Factura A-0001-123',
    );
  });

  it('la categoría si el nombre es la descripción, el proveedor si tiene y el medio', () => {
    const conTodo = { ...base, descripcion: 'Harina', proveedor: 'Granja El Nido' };
    expect(detalleDelGasto(conTodo)).toBe('Mercadería · Granja El Nido · Transferencia');
    expect(detalleDelGasto(base)).toBe('Transferencia');
  });
});

describe('marcasDelGasto', () => {
  it('fijo con su frecuencia, de caja y anulado', () => {
    expect(marcasDelGasto({ frecuencia: 'mensual', cierre_id: null, anulado: false })).toEqual([
      'Fijo · Todos los meses',
    ]);
    expect(marcasDelGasto({ frecuencia: null, cierre_id: 'c', anulado: true })).toEqual([
      'De caja',
      'Anulado',
    ]);
    expect(
      marcasDelGasto({
        frecuencia: null,
        cierre_id: 'c',
        turno: 1,
        fecha: '2026-11-21',
        anulado: false,
      }),
    ).toEqual(['De caja · Mediodía 21/11']);
    expect(marcasDelGasto({ frecuencia: null, cierre_id: null, anulado: false })).toEqual([]);
  });

  // Pedido 118: la mercaderia con lo que vino se distingue en la lista.
  it('el que trae lo que vino dice «Con detalle»', () => {
    const conDetalle = { frecuencia: null, cierre_id: null, anulado: false, conDetalle: true };
    expect(marcasDelGasto(conDetalle)).toEqual(['Con detalle']);
  });
});

describe('fechaCorta', () => {
  it('el día sin cero y el mes en tres letras', () => {
    expect(fechaCorta('2026-11-05')).toEqual({ dia: '5', mes: 'nov' });
    expect(fechaCorta('2026-01-22')).toEqual({ dia: '22', mes: 'ene' });
  });
});

describe('tonoDeLaMarca', () => {
  it('cada frecuencia de un fijo tiene su color; lo demas, el violeta de siempre', () => {
    expect(tonoDeLaMarca('Fijo · Todos los meses')).toBe('violeta');
    expect(tonoDeLaMarca('Fijo · Cada dos meses')).toBe('celeste');
    expect(tonoDeLaMarca('Fijo · Una vez por año')).toBe('ambar');
    expect(tonoDeLaMarca('De caja')).toBe('violeta');
  });
});

describe('qué gastos van pintados como mercadería (pedido 180)', () => {
  it('la mercadería, tenga o no detalle', () => {
    expect(vaPintadoDeMercaderia({ mercaderia: true, anulado: false })).toBe(true);
  });

  it('lo de otra categoría no', () => {
    expect(vaPintadoDeMercaderia({ mercaderia: false, anulado: false })).toBe(false);
  });

  it('lo anulado queda apagado, sin color', () => {
    expect(vaPintadoDeMercaderia({ mercaderia: true, anulado: true })).toBe(false);
  });
});

// Santiago, 2026-12-13 (pedido 223): Pagados dice el saldo a favor que se usó al pagar.
describe('el saldo a favor usado en un pago', () => {
  const pago = (credito_usado_centavos: number, anulado = false) => ({
    monto_centavos: 125_000_000,
    credito_usado_centavos,
    anulado,
  });

  it('dice cuánto saldo se usó y cuánto se pagó de verdad', () => {
    expect(saldoUsadoDelGasto(pago(3_600_000))).toBe(
      'Usaste $36.000,00 de saldo a favor · pagaste $1.214.000,00',
    );
  });

  it('sin saldo usado no dice nada', () => {
    expect(saldoUsadoDelGasto(pago(0))).toBeNull();
  });

  it('anulado no dice nada: el saldo volvió al proveedor', () => {
    expect(saldoUsadoDelGasto(pago(3_600_000, true))).toBeNull();
  });
});

describe('la píldora del saldo a favor, debajo del monto (pedido 224)', () => {
  const pago = (credito_usado_centavos: number, anulado = false) => ({
    monto_centavos: 125_000_000,
    credito_usado_centavos,
    anulado,
  });

  it('dice corto cuánto saldo se usó, y entero lo que se pagó de verdad', () => {
    expect(pildoraDelSaldo(pago(3_600_000))).toEqual({
      corto: '−$36.000,00 de saldo a favor',
      completo: 'Usaste $36.000,00 de saldo a favor · pagaste $1.214.000,00',
    });
  });

  it('sin saldo usado o anulado, no hay píldora', () => {
    expect(pildoraDelSaldo(pago(0))).toBeNull();
    expect(pildoraDelSaldo(pago(3_600_000, true))).toBeNull();
  });
});
