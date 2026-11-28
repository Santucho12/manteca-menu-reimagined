import { describe, expect, it } from 'vitest';
import { PERIODOS_DE_REPORTES, periodoDelRango, rangoDelPeriodo } from './periodoRapido';

const HOY = '2026-11-21';

describe('los períodos rápidos de los filtros de fecha', () => {
  it('hoy es solo hoy; semana, los últimos 7 días; mes, del 1 a hoy', () => {
    expect(rangoDelPeriodo('hoy', HOY)).toEqual({ desde: HOY, hasta: HOY });
    expect(rangoDelPeriodo('semana', HOY)).toEqual({ desde: '2026-11-15', hasta: HOY });
    expect(rangoDelPeriodo('mes', HOY)).toEqual({ desde: '2026-11-01', hasta: HOY });
  });

  it('reconoce qué período es un rango, para marcarlo elegido', () => {
    expect(periodoDelRango(HOY, HOY, HOY)).toBe('hoy');
    expect(periodoDelRango('2026-11-15', HOY, HOY)).toBe('semana');
    expect(periodoDelRango('2026-11-01', HOY, HOY)).toBe('mes');
  });

  it('un rango que no es ninguno de los tres es personalizado', () => {
    expect(periodoDelRango('2026-11-10', '2026-11-12', HOY)).toBeNull();
    expect(periodoDelRango('2026-10-01', '2026-10-31', HOY)).toBeNull();
  });

  it('el 1 del mes, "hoy" y "mes" son el mismo rango: se marca hoy', () => {
    expect(periodoDelRango('2026-11-01', '2026-11-01', '2026-11-01')).toBe('hoy');
  });
});

describe('los períodos de Reportes', () => {
  it('suman 3 meses y año a hoy, semana y mes', () => {
    expect(PERIODOS_DE_REPORTES.map((p) => p.texto)).toEqual([
      'Hoy',
      'Semana',
      'Mes',
      '3 meses',
      'Año',
    ]);
  });

  it('3 meses es desde el 1 de hace dos meses; año, desde el 1 de enero', () => {
    expect(rangoDelPeriodo('trimestre', HOY)).toEqual({ desde: '2026-09-01', hasta: HOY });
    expect(rangoDelPeriodo('anio', HOY)).toEqual({ desde: '2026-01-01', hasta: HOY });
  });

  it('3 meses cruza de año', () => {
    expect(rangoDelPeriodo('trimestre', '2027-01-15').desde).toBe('2026-11-01');
  });

  it('los reconoce solo donde se ofrecen', () => {
    expect(periodoDelRango('2026-09-01', HOY, HOY, PERIODOS_DE_REPORTES)).toBe('trimestre');
    expect(periodoDelRango('2026-09-01', HOY, HOY)).toBeNull();
  });
});
