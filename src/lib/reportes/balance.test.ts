import { describe, expect, it } from 'vitest';
import { balanceDelDueno, type LeidoDelBalance } from './balance';
import type { CierreDelReporte } from './caja';

// Lo que muestra Balance, armado con lo leído (Santiago, 2026-11-29, pedido 163). Del 1 al 3 de
// noviembre de 2026, hoy el 3: se vendieron $10.000 ($6.000 en efectivo), se gastaron $7.000,
// se retiraron $4.000 de la caja y faltaron $300 en un cierre.

const cierre = (fecha: string, retiros: number, faltante = 0): CierreDelReporte => ({
  id: `c-${fecha}`,
  fecha,
  turno: 2,
  personaId: 'p',
  persona: 'Ana',
  declaradoCentavos: 0,
  estado: 'cierra',
  faltanteCentavos: faltante,
  sobranteCentavos: 0,
  medios: [],
  controles: [],
  retirosCentavos: retiros,
  ingresosCentavos: 0,
  gastosCentavos: 0,
});

const gasto = (dia: string, categoria: string, monto: number) => ({
  dia,
  categoria_id: categoria,
  categoria,
  monto_centavos: monto,
});

const LEIDO: LeidoDelBalance = {
  ventas: [
    { dia: '2026-11-01', ventas: 3, monto_centavos: 400000 },
    { dia: '2026-11-02', ventas: 5, monto_centavos: 600000 },
  ],
  gastos: [gasto('2026-11-01', 'Sueldos', 500000), gasto('2026-11-03', 'Mercadería', 200000)],
  tendencia: {
    ventas: [
      { dia: '2026-10-15', ventas: 1, monto_centavos: 800000 },
      { dia: '2026-11-01', ventas: 3, monto_centavos: 400000 },
    ],
    gastos: [],
  },
  cierres: [cierre('2026-11-01', 150000, 30000), cierre('2026-11-02', 250000)],
  medios: [
    { medio: 'efectivo', ventas: 4, monto_centavos: 600000 },
    { medio: 'qr', ventas: 4, monto_centavos: 400000 },
  ],
  turnosSinCierre: 1,
  porPagar: [
    { fecha: '2026-10-20', montoCentavos: 100000 },
    { fecha: '2026-11-25', montoCentavos: 50000 },
  ],
  sinClasificar: [{ fecha: '2026-10-30' }, { fecha: '2026-11-02' }],
};
const PERIODO = { desde: '2026-11-01', hasta: '2026-11-03' };

describe('balanceDelDueno', () => {
  const balance = balanceDelDueno(LEIDO, PERIODO, '2026-11-03');

  it('la cuenta: vendiste $10.000 ($6.000 en efectivo), gastaste $7.000 y te quedaron $3.000', () => {
    expect(balance.cuenta).toEqual({
      vendidoCentavos: 1000000,
      efectivoCentavos: 600000,
      gastadoCentavos: 700000,
      teQuedoCentavos: 300000,
      deCada100: 3000,
    });
  });

  it('en qué se fue cada $100: sueldos $50, mercadería $20 y te quedaron $30', () => {
    expect(balance.tramos.map((t) => [t.nombre, t.deCada100])).toEqual([
      ['Sueldos', 5000],
      ['Mercadería', 2000],
      ['Te quedó', 3000],
    ]);
  });

  it('además: lo retirado, lo que todavía se debe y lo que faltó en la caja', () => {
    expect(balance.ademas).toEqual({
      retiradoCentavos: 400000,
      debes: { totalCentavos: 150000, cantidad: 2, vencidos: 1, hasta: '2026-11-30' },
      faltanteCentavos: 30000,
      sobranteCentavos: 0,
    });
  });

  it('avisa lo que falta cargar: el turno sin cierre, el pago vencido y el gasto sin clasificar del período', () => {
    expect(balance.avisos.map((a) => a.texto)).toEqual([
      '1 turno sin cierre: lo retirado y lo que faltó en la caja salen de los cierres',
      '1 pago vencido sin marcar: si ya lo pagaste, falta en lo gastado',
      '1 gasto sin clasificar: no se sabe en qué se fue',
    ]);
  });

  it('el día por día y los meses de la tendencia', () => {
    expect(
      balance.dias.map((d) => [d.clave, d.vendidoCentavos, d.gastadoCentavos, d.retiradoCentavos]),
    ).toEqual([
      ['2026-11-01', 400000, 500000, 150000],
      ['2026-11-02', 600000, 0, 250000],
      ['2026-11-03', 0, 200000, 0],
    ]);
    expect(balance.meses.map((m) => m.mes)).toEqual(['2026-10', '2026-11']);
  });

  it('si no hay ventas ni gastos, está vacío', () => {
    expect(balance.vacio).toBe(false);
    const nada = { ...LEIDO, ventas: [], gastos: [] };
    expect(balanceDelDueno(nada, PERIODO, '2026-11-03').vacio).toBe(true);
  });
});
