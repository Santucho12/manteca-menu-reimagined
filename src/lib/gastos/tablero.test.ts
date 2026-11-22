import { describe, expect, it } from 'vitest';
import type { FilaDeRecurrente } from './consultas';
import type { Pendiente } from './porPagar';
import {
  anchoDeBarra,
  fijosDelTablero,
  proximosDelTablero,
  resumenDeLaCarga,
  tonoDeLoQueFalta,
  tonoDeVencimiento,
  totalDelResumen,
} from './tablero';

const HOY = '2026-11-21';

function fijo(id: string, activo: boolean, primerVencimiento: string): FilaDeRecurrente {
  return {
    id,
    descripcion: `Fijo ${id}`,
    monto_centavos: 10_000,
    medio_de_pago: 'transferencia',
    frecuencia: 'mensual',
    primer_vencimiento: primerVencimiento,
    generar_desde: null,
    activo,
    categoria: 'Alquiler',
    proveedor: null,
  };
}

function pendiente(id: string, vencimiento: string): Pendiente {
  return {
    id,
    vencimiento,
    descripcion: `Por pagar ${id}`,
    monto_centavos: 5_000,
    medio_de_pago: null,
    recurrente_id: null,
    categoria: 'Servicios',
    proveedor: null,
    frecuencia: null,
  };
}

describe('el tablero de Gastos', () => {
  it('junta lo por pagar y los próximos pagos de los fijos activos, lo vencido primero', () => {
    const tablero = proximosDelTablero({
      recurrentes: [fijo('a', true, '2026-11-25'), fijo('b', false, '2026-11-23')],
      porPagar: [pendiente('c', '2026-11-10')],
      tomados: new Set(),
      hoy: HOY,
    });
    expect(tablero.items.map((i) => i.clave)).toEqual(['c', 'a|2026-11-25']);
    expect(tablero.pausados.map((p) => p.id)).toEqual(['b']);
    expect(tablero.activos).toBe(1);
  });

  it('cuenta lo vencido y lo que falta pagar hasta fin de mes', () => {
    const tablero = proximosDelTablero({
      recurrentes: [fijo('a', true, '2026-11-25')],
      porPagar: [pendiente('c', '2026-11-10'), pendiente('d', '2026-12-05')],
      tomados: new Set(),
      hoy: HOY,
    });
    expect(tablero.vencidos).toBe(1);
    expect(tablero.faltaEsteMesCentavos).toBe(15_000);
    expect(tablero.totalCentavos).toBe(20_000);
  });

  it('deja afuera lo que vence después de los próximos 30 días', () => {
    const tablero = proximosDelTablero({
      recurrentes: [],
      porPagar: [pendiente('c', '2026-12-21'), pendiente('d', '2026-12-22')],
      tomados: new Set(),
      hoy: HOY,
    });
    expect(tablero.items.map((i) => i.clave)).toEqual(['c']);
  });

  it('el tono de un vencimiento: rojo si ya venció, naranja si es en tres días, violeta después', () => {
    expect(tonoDeVencimiento('2026-11-20', HOY)).toBe('mal');
    expect(tonoDeVencimiento('2026-11-21', HOY)).toBe('naranja');
    expect(tonoDeVencimiento('2026-11-24', HOY)).toBe('naranja');
    expect(tonoDeVencimiento('2026-11-25', HOY)).toBe('violeta');
  });

  it('el largo de la barra de una categoría, contra la que más suma; nunca invisible', () => {
    expect(anchoDeBarra(50_000, 100_000)).toBe(50);
    expect(anchoDeBarra(100_000, 100_000)).toBe(100);
    expect(anchoDeBarra(1, 100_000)).toBe(4);
    expect(anchoDeBarra(0, 0)).toBe(0);
  });
  it('cada fijo con su próximo pago; los pausados, sin próximo pago y al final', () => {
    const filas = fijosDelTablero(
      [fijo('b', false, '2026-11-23'), fijo('a', true, '2026-11-25')],
      HOY,
      new Set(),
    );
    expect(filas.map((f) => [f.fijo.id, f.proximo])).toEqual([
      ['a', '2026-11-25'],
      ['b', null],
    ]);
  });

  it('el resumen de la carga dice qué va a quedar anotado', () => {
    expect(resumenDeLaCarga({ seRepite: 'no', yaPagado: 'si', monto: '12.345,5' })).toEqual({
      tipo: 'gasto',
      titulo: 'Gasto pagado',
      montoCentavos: 1_234_550,
    });
    expect(resumenDeLaCarga({ seRepite: 'no', yaPagado: 'no', monto: '' }).titulo).toBe(
      'Queda por pagar',
    );
    expect(resumenDeLaCarga({ seRepite: 'mensual', yaPagado: 'si', monto: 'x' })).toEqual({
      tipo: 'fijo',
      titulo: 'Gasto fijo',
      montoCentavos: null,
    });
  });

  it('lo pagado en el mes, junto de todas las categorías', () => {
    const resumen = [
      categoria('a', [
        ['2026-11-01', 1_000],
        ['2026-11-03', 500],
      ]),
      categoria('b', [['2026-11-03', 250]]),
    ];
    expect(totalDelResumen(resumen)).toEqual({ totalCentavos: 1_750, cantidad: 3 });
  });

  it('lo que falta pagar: rojo si hay algo vencido, naranja si hay algo, verde si nada', () => {
    expect(tonoDeLoQueFalta(10_000, 1)).toBe('mal');
    expect(tonoDeLoQueFalta(10_000, 0)).toBe('naranja');
    expect(tonoDeLoQueFalta(0, 0)).toBe('bien');
  });
});

function categoria(id: string, gastos: [string, number][]) {
  return {
    categoriaId: id,
    nombre: id,
    cantidad: gastos.length,
    totalCentavos: gastos.reduce((t, [, m]) => t + m, 0),
    gastos: gastos.map(([fecha, montoCentavos], i) => ({
      id: id + i,
      fecha,
      descripcion: null,
      montoCentavos,
    })),
  };
}
