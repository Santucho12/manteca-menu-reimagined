import { describe, expect, it } from 'vitest';
import { diaPorDia, retirosPorDia } from './diaPorDia';

// Día por día del dueño: lo vendido, lo gastado y lo retirado de la caja (pedido 163).

const punto = (clave: string, montoCentavos: number) => ({ clave, montoCentavos, cantidad: 0 });

describe('retirosPorDia', () => {
  it('suma los retiros de los cierres de cada día; un cierre sin retiros no suma', () => {
    expect(
      retirosPorDia([
        { fecha: '2026-11-20', retirosCentavos: 50000 },
        { fecha: '2026-11-20', retirosCentavos: 20000 },
        { fecha: '2026-11-21', retirosCentavos: 0 },
      ]),
    ).toEqual([punto('2026-11-20', 70000)]);
  });
});

describe('diaPorDia', () => {
  // Del viernes 20 al domingo 22 de noviembre de 2026.
  const periodo = { desde: '2026-11-20', hasta: '2026-11-22' };
  const ventas = [punto('2026-11-20', 117700), punto('2026-11-22', 226350)];
  const gastos = [punto('2026-11-20', 22300), punto('2026-11-21', 29850)];
  const retiros = [punto('2026-11-20', 57000), punto('2026-11-22', 105500)];

  it('cada día con su día de la semana, lo vendido, lo gastado y lo retirado', () => {
    expect(diaPorDia({ ventas, gastos, retiros }, periodo, '2026-11-22')).toEqual([
      {
        clave: '2026-11-20',
        texto: '20/11/2026',
        detalle: 'Viernes',
        vendidoCentavos: 117700,
        gastadoCentavos: 22300,
        retiradoCentavos: 57000,
        sinMovimiento: false,
      },
      {
        clave: '2026-11-21',
        texto: '21/11/2026',
        detalle: 'Sábado',
        vendidoCentavos: 0,
        gastadoCentavos: 29850,
        retiradoCentavos: 0,
        sinMovimiento: false,
      },
      {
        clave: '2026-11-22',
        texto: '22/11/2026',
        detalle: 'Domingo',
        vendidoCentavos: 226350,
        gastadoCentavos: 0,
        retiradoCentavos: 105500,
        sinMovimiento: false,
      },
    ]);
  });

  it('los días que todavía no llegaron no aparecen; un día sin nada va apagado', () => {
    const filas = diaPorDia({ ventas: [], gastos: [], retiros: [] }, periodo, '2026-11-21');
    expect(filas.map((f) => f.clave)).toEqual(['2026-11-20', '2026-11-21']);
    expect(filas.every((f) => f.sinMovimiento)).toBe(true);
  });

  it('un período de más de 62 días va mes por mes, sumando cada mes', () => {
    const largo = { desde: '2026-09-01', hasta: '2026-11-30' };
    const filas = diaPorDia({ ventas, gastos, retiros }, largo, '2026-11-30');
    expect(filas.map((f) => f.texto)).toEqual(['sep 2026', 'oct 2026', 'nov 2026']);
    expect(filas[2]).toMatchObject({
      detalle: null,
      vendidoCentavos: 344050,
      gastadoCentavos: 52150,
      retiradoCentavos: 162500,
    });
  });
});
