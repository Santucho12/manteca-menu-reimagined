import { describe, expect, it } from 'vitest';
import type { FilaDeRecurrente } from './consultas';
import type { Pendiente } from './porPagar';
import {
  saldoDelResumen,
  anchoDeBarra,
  proximosDelTablero,
  resumenDeLaCarga,
  tonoDeLoQueFalta,
  tonoDeVencimiento,
  totalDelResumen,
  vistasDePorPagar,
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
  // Pedido 171: Próximos pagos y Gastos fijos, en una tabla con tres botones.
  it('por vencer: lo vencido y lo de 30 días; fijos: todos, los pausados al final; otros: sin límite', () => {
    const vistas = vistasDePorPagar({
      recurrentes: [
        fijo('a', true, '2026-11-25'),
        fijo('b', false, '2026-11-23'),
        fijo('d', true, '2027-03-10'),
      ],
      porPagar: [
        pendiente('c', '2026-11-10'),
        pendiente('e', '2027-02-01'),
        { ...pendiente('f', '2026-11-15'), recurrente_id: 'a', frecuencia: 'mensual' },
      ],
      tomados: new Set(),
      hoy: HOY,
    });
    expect(vistas.porVencer.map((i) => i.clave)).toEqual(['c', 'f', 'a|2026-11-25']);
    expect(vistas.fijos.map((i) => i.clave)).toEqual([
      'f',
      'a|2026-11-25',
      'd|2027-03-10',
      'pausado|b',
    ]);
    expect(vistas.otros.map((i) => i.clave)).toEqual(['c', 'e']);
  });

  // Pedido 172: lo quitado con «No se paga» en los últimos 30 días, con Volver a por pagar.
  it('lo quitado va al final de su vista; en Gastos fijos, antes de los pausados', () => {
    const vistas = vistasDePorPagar({
      recurrentes: [fijo('a', true, '2026-11-25'), fijo('b', false, '2026-11-23')],
      porPagar: [pendiente('c', '2026-11-10')],
      quitados: [
        { ...pendiente('q1', '2026-11-05'), recurrente_id: 'a', frecuencia: 'mensual' },
        pendiente('q2', '2026-11-01'),
      ],
      tomados: new Set(),
      hoy: HOY,
    });
    expect(vistas.porVencer.map((i) => i.clave)).toEqual(['c', 'a|2026-11-25']);
    expect(vistas.fijos.map((i) => i.clave)).toEqual(['a|2026-11-25', 'q1', 'pausado|b']);
    expect(vistas.otros.map((i) => i.clave)).toEqual(['c', 'q2']);
    expect(vistas.otros[1]).toMatchObject({ quitado: true, porPagarId: 'q2' });
  });

  it('un fijo pausado va sin fecha ni pago, marcado como pausado', () => {
    const vistas = vistasDePorPagar({
      recurrentes: [fijo('b', false, '2026-11-23')],
      porPagar: [],
      tomados: new Set(),
      hoy: HOY,
    });
    expect(vistas.fijos).toMatchObject([
      { pausado: true, porPagarId: null, fijoId: 'b', fecha: '' },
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
    expect(totalDelResumen(resumen)).toEqual({ totalCentavos: 1_750, cantidad: 3, notas: 0 });
  });

  it('lo pagado en el mes cuenta aparte las notas de crédito (pedido 223)', () => {
    const conNotas = {
      ...categoria('m', [
        ['2026-11-01', 1_000],
        ['2026-11-02', -200],
        ['2026-11-04', -100],
      ]),
      cantidad: 1,
      notas: 2,
    };
    const resumen = [conNotas, categoria('a', [['2026-11-03', 250]])];
    expect(totalDelResumen(resumen)).toEqual({ totalCentavos: 950, cantidad: 2, notas: 2 });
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
    notas: 0,
    totalCentavos: gastos.reduce((t, [, m]) => t + m, 0),
    gastos: gastos.map(([fecha, montoCentavos], i) => ({
      id: id + i,
      fecha,
      descripcion: null,
      montoCentavos,
    })),
  };
}

describe('el saldo a favor en el resumen del gasto (pedido 225)', () => {
  it('dice el saldo usado y lo que se pagó de verdad', () => {
    expect(saldoDelResumen(125_000_000, 3_600_000)).toEqual({
      usado: '−$36.000,00',
      pagado: '$1.214.000,00',
    });
  });

  it('sin saldo usado, o sin monto que se lea, no dice nada', () => {
    expect(saldoDelResumen(125_000_000, 0)).toBeNull();
    expect(saldoDelResumen(null, 3_600_000)).toBeNull();
  });
});
