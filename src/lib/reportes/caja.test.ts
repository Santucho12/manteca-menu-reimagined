import { describe, expect, it } from 'vitest';
import {
  diferenciasDelGrafico,
  filasDeCaja,
  MAXIMO_DE_DIFERENCIAS,
  resumenPorEmpleado,
} from './caja';

const cierre = (fecha: string, persona: string, diferenciaCentavos: number | null) => ({
  fecha,
  turno: 2 as const,
  persona,
  declaradoCentavos: 2000000,
  diferenciaCentavos,
});

describe('reporte de caja', () => {
  it('suma los turnos pendientes y los días que no abrió, del más nuevo al más viejo', () => {
    const filas = filasDeCaja(
      [
        { ...cierre('2026-10-02', 'Ana', null), turno: 2 },
        { ...cierre('2026-10-04', 'Beto', -5000), turno: 1 },
      ],
      [
        { fecha: '2026-10-04', turno: 2 },
        { fecha: '2026-10-03', turno: 1 },
      ],
      ['2026-10-05'],
    );
    expect(filas.map((f) => [f.fecha, f.turno, f.cierre?.persona ?? null, f.noAbrio])).toEqual([
      ['2026-10-05', null, null, true],
      ['2026-10-04', 2, null, false],
      ['2026-10-04', 1, 'Beto', false],
      ['2026-10-03', 1, null, false],
      ['2026-10-02', 2, 'Ana', false],
    ]);
  });

  it('un día que no abrió pero tiene cierre no se marca', () => {
    const filas = filasDeCaja(
      [{ ...cierre('2026-10-02', 'Ana', null), turno: 2 }],
      [],
      ['2026-10-02'],
    );
    expect(filas).toHaveLength(1);
  });

  it('resume por empleado, con lo que faltó y lo que sobró por separado', () => {
    const cierres = [
      cierre('2026-10-02', 'Beto', null),
      cierre('2026-10-03', 'Ana', -5000),
      cierre('2026-10-04', 'Ana', 2000),
      cierre('2026-10-05', 'Beto', 0),
    ];
    expect(resumenPorEmpleado(cierres)).toEqual([
      { persona: 'Ana', cierres: 2, faltanteCentavos: 5000, sobranteCentavos: 2000 },
      { persona: 'Beto', cierres: 2, faltanteCentavos: 0, sobranteCentavos: 0 },
    ]);
  });
});

describe('diferenciasDelGrafico', () => {
  it('en un periodo de mas de un año la etiqueta lleva el año', () => {
    const anio = { desde: '2025-11-27', hasta: '2026-11-26' };
    expect(diferenciasDelGrafico([cierre('2025-11-28', 'Ana', 100)], anio)).toEqual([
      { nombre: '28/11/25 Noche', montoCentavos: 100 },
    ]);
  });

  it('con muchas diferencias quedan las mas grandes, en orden de fecha', () => {
    const dia = (i: number) =>
      `2026-${i < 28 ? '01' : '02'}-${String((i % 28) + 1).padStart(2, '0')}`;
    const cierres = Array.from({ length: MAXIMO_DE_DIFERENCIAS + 9 }, (_, i) =>
      cierre(dia(i), 'Ana', i % 4 === 0 && i < 36 ? 10 : -5000),
    );
    const barras = diferenciasDelGrafico(cierres);
    expect(barras).toHaveLength(MAXIMO_DE_DIFERENCIAS);
    expect(barras.every((b) => b.montoCentavos === -5000)).toBe(true);
    expect(barras[0]!.nombre).toBe('02/01 Noche');
  });

  it('lleva solo los cierres con diferencia, con su turno, del mas viejo al mas nuevo', () => {
    expect(
      diferenciasDelGrafico([
        { ...cierre('2026-10-04', 'Beto', -5000), turno: 1 },
        cierre('2026-10-03', 'Ana', null),
        cierre('2026-10-03', 'Ana', 0),
        cierre('2026-10-02', 'Ana', 2000),
      ]),
    ).toEqual([
      { nombre: '02/10 Noche', montoCentavos: 2000 },
      { nombre: '04/10 Mediodía', montoCentavos: -5000 },
    ]);
  });
});
