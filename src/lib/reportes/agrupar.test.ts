import { describe, expect, it } from 'vitest';
import {
  agrupar,
  clavesDe,
  completarPeriodo,
  escalaDe,
  etiquetaDe,
  serieDelPeriodo,
  tituloDelGrafico,
} from './agrupar';

const punto = (clave: string, montoCentavos: number, cantidad = 1) => ({
  clave,
  montoCentavos,
  cantidad,
});

describe('agrupar', () => {
  it('completa con cero los dias sin datos, hasta hoy', () => {
    const periodo = { desde: '2026-11-01', hasta: '2026-11-30' };
    const puntos = [punto('2026-11-02', 500), punto('2026-11-04', 700)];
    expect(completarPeriodo(puntos, periodo, 'dia', '2026-11-04')).toEqual([
      { clave: '2026-11-01', montoCentavos: 0, cantidad: 0 },
      punto('2026-11-02', 500),
      { clave: '2026-11-03', montoCentavos: 0, cantidad: 0 },
      punto('2026-11-04', 700),
    ]);
  });

  it('por mes completa los meses sin datos', () => {
    const periodo = { desde: '2026-08-05', hasta: '2026-10-26' };
    const puntos = [punto('2026-08-10', 500), punto('2026-10-01', 700)];
    expect(completarPeriodo(puntos, periodo, 'mes', '2026-11-26')).toEqual([
      punto('2026-08', 500),
      { clave: '2026-09', montoCentavos: 0, cantidad: 0 },
      punto('2026-10', 700),
    ]);
  });

  it('el grafico se llama por lo que muestra', () => {
    expect(tituloDelGrafico('dia')).toBe('Día a día');
    expect(tituloDelGrafico('mes')).toBe('Mes a mes');
  });

  it('va por dia hasta 62 dias y por mes si es mas largo', () => {
    expect(escalaDe({ desde: '2026-01-01', hasta: '2026-03-03' })).toBe('dia');
    expect(escalaDe({ desde: '2026-01-01', hasta: '2026-03-04' })).toBe('mes');
  });

  it('junta los dias de cada mes', () => {
    const dias = [
      punto('2026-01-05', 100, 2),
      punto('2026-01-20', 50, 1),
      punto('2026-02-01', 70, 3),
    ];
    expect(agrupar(dias, 'mes')).toEqual([punto('2026-01', 150, 3), punto('2026-02', 70, 3)]);
    expect(agrupar(dias, 'dia')).toEqual(dias);
  });

  it('lista cada dia o cada mes del periodo, cruzando el año', () => {
    expect(clavesDe({ desde: '2026-12-30', hasta: '2027-01-02' }, 'dia')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(clavesDe({ desde: '2026-11-15', hasta: '2027-02-01' }, 'mes')).toEqual([
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
    ]);
  });

  it('arma la serie del período, con cero donde no hubo', () => {
    const periodo = { desde: '2026-10-01', hasta: '2026-10-03' };
    expect(serieDelPeriodo(periodo, [punto('2026-10-02', 500, 3)], 'dia')).toEqual([
      { etiqueta: '01/10', montoCentavos: 0, cantidad: 0 },
      { etiqueta: '02/10', montoCentavos: 500, cantidad: 3 },
      { etiqueta: '03/10', montoCentavos: 0, cantidad: 0 },
    ]);
  });

  it('los dias que todavia no pasaron no tienen punto, en vez de caer a cero', () => {
    const periodo = { desde: '2026-10-01', hasta: '2026-10-03' };
    const serie = serieDelPeriodo(periodo, [punto('2026-10-01', 500)], 'dia', '2026-10-02');
    expect(serie.map((p) => p.montoCentavos)).toEqual([500, 0, null]);
    expect(serie.map((p) => p.cantidad)).toEqual([1, 0, null]);
  });

  it('por mes, la cantidad suma la de cada día del mes', () => {
    const periodo = { desde: '2026-10-01', hasta: '2026-11-30' };
    const puntos = [punto('2026-10-02', 500, 2), punto('2026-10-20', 700, 5)];
    expect(serieDelPeriodo(periodo, puntos, 'mes').map((p) => p.cantidad)).toEqual([7, 0]);
  });

  it('por mes, el mes que todavia no empezo no tiene punto', () => {
    const periodo = { desde: '2026-10-01', hasta: '2026-12-31' };
    const serie = serieDelPeriodo(periodo, [], 'mes', '2026-11-15');
    expect(serie.map((p) => p.montoCentavos)).toEqual([0, 0, null]);
  });

  it('etiqueta los meses con su nombre corto', () => {
    expect(etiquetaDe('2026-10', 'mes')).toBe('oct 2026');
  });
});
