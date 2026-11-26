import { describe, expect, it } from 'vitest';
import {
  detalleDelGasto,
  fechaCorta,
  marcaDeDetalle,
  marcasDelGasto,
  nombreDelGasto,
  tonoDeLaMarca,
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

describe('marcaDeDetalle', () => {
  // Pedido 118: la mercaderia cargada con lo que vino se distingue en Gastos y en el proveedor.
  it('dice «Con detalle» si trae lo que vino y no esta anulado', () => {
    expect(marcaDeDetalle({ conDetalle: true, anulado: false })).toBe('Con detalle');
    expect(marcaDeDetalle({ conDetalle: false, anulado: false })).toBeNull();
    expect(marcaDeDetalle({ conDetalle: true, anulado: true })).toBeNull();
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
