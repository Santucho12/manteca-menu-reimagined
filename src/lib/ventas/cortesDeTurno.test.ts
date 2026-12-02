import { describe, expect, it } from 'vitest';
import { corteDeTurno } from './cortesDeTurno';

const venta = (fecha: string, turno: number, cierre: string | null = null) => ({
  fecha,
  turno,
  cierre_id: cierre,
});

// Santiago, 2026-11-21: la lista de Ventas marca hasta qué venta entra cada cierre.
describe('corteDeTurno', () => {
  it('antes de la primera venta y cada vez que cambia el turno hay un corte', () => {
    expect(corteDeTurno(undefined, venta('2026-11-21', 2))).not.toBeNull();
    expect(corteDeTurno(venta('2026-11-21', 2), venta('2026-11-21', 1))).not.toBeNull();
    expect(corteDeTurno(venta('2026-11-21', 1), venta('2026-11-20', 2))).not.toBeNull();
  });

  it('dentro del mismo turno no hay corte', () => {
    expect(corteDeTurno(venta('2026-11-21', 2), venta('2026-11-21', 2))).toBeNull();
  });

  it('con cierre cargado dice a cuál entra y lleva a él; sin cierre, que está sin cerrar', () => {
    expect(corteDeTurno(undefined, venta('2026-11-21', 1, 'abc'))).toEqual({
      texto: 'Cierre del Mediodía · 21/11',
      cargado: true,
      enlace: '/admin/caja/cierres/abc',
    });
    expect(corteDeTurno(undefined, venta('2026-11-21', 2))).toEqual({
      texto: 'Noche · 21/11 · sin cerrar todavía',
      cargado: false,
      enlace: null,
    });
  });

  it('una venta sin turno (las de Fudo) no marca nada', () => {
    expect(
      corteDeTurno(undefined, { fecha: '2026-10-05', turno: undefined, cierre_id: null }),
    ).toBeNull();
  });
});
