import { describe, expect, it } from 'vitest';
import {
  diasDe,
  enlaceDeReporte,
  periodoAnterior,
  periodosDelReporte,
  sumarDias,
  textoDePeriodo,
} from './periodos';

const OCTUBRE = { desde: '2026-10-01', hasta: '2026-10-31' };

describe('periodos', () => {
  it('suma y resta dias cruzando meses y años', () => {
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
    expect(sumarDias('2024-03-01', -1)).toBe('2024-02-29');
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('cuenta los dias de un periodo con sus dos puntas', () => {
    expect(diasDe(OCTUBRE)).toBe(31);
    expect(diasDe({ desde: '2026-10-05', hasta: '2026-10-05' })).toBe(1);
  });

  it('un mes entero se compara con el mes anterior entero', () => {
    expect(periodoAnterior(OCTUBRE)).toEqual({ desde: '2026-09-01', hasta: '2026-09-30' });
    expect(periodoAnterior({ desde: '2026-03-01', hasta: '2026-03-31' })).toEqual({
      desde: '2026-02-01',
      hasta: '2026-02-28',
    });
  });

  it('del 1 a un dia del mes se compara con los mismos dias del mes anterior', () => {
    expect(periodoAnterior({ desde: '2027-01-01', hasta: '2027-01-07' })).toEqual({
      desde: '2026-12-01',
      hasta: '2026-12-07',
    });
    // El 30 de marzo no tiene par en febrero: se compara con febrero entero.
    expect(periodoAnterior({ desde: '2026-03-01', hasta: '2026-03-30' })).toEqual({
      desde: '2026-02-01',
      hasta: '2026-02-28',
    });
  });

  it('otro periodo se compara con el anterior del mismo largo', () => {
    expect(periodoAnterior({ desde: '2026-10-05', hasta: '2026-10-11' })).toEqual({
      desde: '2026-09-28',
      hasta: '2026-10-04',
    });
    expect(periodoAnterior({ desde: '2026-09-15', hasta: '2026-10-14' })).toEqual({
      desde: '2026-08-16',
      hasta: '2026-09-14',
    });
  });

  it('sin fechas en la URL es del 1 a hoy', () => {
    expect(periodosDelReporte({}, '2026-10-11')).toEqual({
      actual: { desde: '2026-10-01', hasta: '2026-10-11' },
      pagina: 1,
      abrir: null,
    });
  });

  it('ordena desde y hasta dados vuelta e ignora una comparación vieja en la URL', () => {
    const leidos = periodosDelReporte(
      { desde: '2026-10-20', hasta: '2026-10-10', cdesde: '2026-02-01', pagina: '3' },
      '2026-10-11',
    );
    expect(leidos).toEqual({
      actual: { desde: '2026-10-10', hasta: '2026-10-20' },
      pagina: 3,
      abrir: null,
    });
  });

  it('lee qué bloque se abrió entero, si es un nombre válido', () => {
    expect(periodosDelReporte({ abrir: 'proveedores' }, '2026-10-11').abrir).toBe('proveedores');
    expect(periodosDelReporte({ abrir: '<script>' }, '2026-10-11').abrir).toBeNull();
  });

  it('el enlace conserva lo que se pida además de las fechas', () => {
    const ruta = '/admin/reportes/productos';
    expect(
      enlaceDeReporte(ruta, {
        actual: OCTUBRE,
        abrir: 'sin-ventas',
        extra: { vista: 'categorias' },
      }),
    ).toBe(`${ruta}?desde=2026-10-01&hasta=2026-10-31&vista=categorias&abrir=sin-ventas`);
  });

  it('arma el enlace con las fechas, y la pagina solo si hace falta', () => {
    const ruta = '/admin/reportes/ventas';
    expect(enlaceDeReporte(ruta, { actual: OCTUBRE })).toBe(
      `${ruta}?desde=2026-10-01&hasta=2026-10-31`,
    );
    expect(enlaceDeReporte(ruta, { actual: OCTUBRE, pagina: 2 })).toBe(
      `${ruta}?desde=2026-10-01&hasta=2026-10-31&pagina=2`,
    );
  });

  it('muestra un periodo como texto', () => {
    expect(textoDePeriodo(OCTUBRE)).toBe('del 01/10/2026 al 31/10/2026');
  });
});
