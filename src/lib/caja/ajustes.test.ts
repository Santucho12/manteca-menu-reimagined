import { describe, expect, it } from 'vitest';
import { esquemaDeAjustes } from './ajustes';

const BIEN = { mediodia: '15:00', noche: '23:00', tolerancia: '500', diferenciaGrande: '20.000' };

describe('los ajustes de caja se guardan juntos (Santiago, 2026-11-20)', () => {
  it('pide horas en orden y la tolerancia', () => {
    expect(esquemaDeAjustes.safeParse(BIEN).success).toBe(true);
    const mal = esquemaDeAjustes.safeParse({
      ...BIEN,
      mediodia: '23:30',
      tolerancia: '',
      diferenciaGrande: '',
    });
    expect(mal.success).toBe(false);
    const caminos = mal.error?.issues.map((i) => i.path[0]);
    expect(caminos).toEqual(expect.arrayContaining(['mediodia', 'tolerancia', 'diferenciaGrande']));
  });

  it('la diferencia grande es un monto que no baja de la tolerancia (2026-11-22)', () => {
    const mensaje = (diferenciaGrande: string) =>
      esquemaDeAjustes.safeParse({ ...BIEN, diferenciaGrande }).error?.issues[0]?.message;
    expect(mensaje('300')).toBe('Tiene que ser mayor que la tolerancia.');
    expect(mensaje('500')).toBe('Tiene que ser mayor que la tolerancia.');
    expect(mensaje('0')).toBe('Escribí desde cuánto es una diferencia grande.');
    expect(mensaje('')).toBe('Escribí desde cuánto es una diferencia grande.');
    expect(mensaje('501')).toBeUndefined();
  });
});
