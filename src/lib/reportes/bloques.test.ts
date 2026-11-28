import { describe, expect, it } from 'vitest';
import { filasDelBloque, PRIMERAS, rutaNueva } from './bloques';

const filas = Array.from({ length: PRIMERAS + 3 }, (_, i) => i);

describe('filasDelBloque', () => {
  it('muestra las primeras y cuántas quedan; abierto, todas', () => {
    expect(filasDelBloque(filas, false)).toEqual({
      filas: filas.slice(0, PRIMERAS),
      escondidas: 3,
    });
    expect(filasDelBloque(filas, true)).toEqual({ filas, escondidas: 0 });
    expect(filasDelBloque([1, 2], false)).toEqual({ filas: [1, 2], escondidas: 0 });
  });
});

describe('rutaNueva', () => {
  const fechas = { desde: '2026-10-01', hasta: '2026-10-31' };

  it('cada reporte que se fue lleva a su apartado con el mismo período', () => {
    expect(rutaNueva('ganancia', fechas)).toBe(
      '/admin/reportes/productos?desde=2026-10-01&hasta=2026-10-31',
    );
    expect(rutaNueva('categorias', fechas)).toBe(
      '/admin/reportes/productos?desde=2026-10-01&hasta=2026-10-31&vista=categorias',
    );
    expect(rutaNueva('tipos', fechas)).toBe(
      '/admin/reportes/cobros?desde=2026-10-01&hasta=2026-10-31',
    );
    expect(rutaNueva('gastos-por-periodo', {})).toBe('/admin/reportes/gastos');
  });

  it('no pasa nada que no sean fechas válidas', () => {
    expect(rutaNueva('tipos', { desde: '2026-10-01', otra: 'x', hasta: 'no-es-fecha' })).toBe(
      '/admin/reportes/cobros?desde=2026-10-01',
    );
  });
});
