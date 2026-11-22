import { describe, expect, it } from 'vitest';
import { FILTRO_DE_CAJA, esDeCaja, marcaDeCaja } from './deCaja';

// Acciones rápidas de la caja (pedido 105): un gasto anotado en el turno ya es de la caja, aunque
// todavía no tenga su cierre.
describe('esDeCaja', () => {
  it('salió de un cierre o se anotó en el turno', () => {
    expect(esDeCaja({ cierre_id: 'c1' })).toBe(true);
    expect(esDeCaja({ cierre_id: null, anotado_en_el_turno: true })).toBe(true);
  });

  it('un gasto común no es de la caja', () => {
    expect(esDeCaja({ cierre_id: null })).toBe(false);
    expect(esDeCaja({ cierre_id: null, anotado_en_el_turno: false })).toBe(false);
  });
});

describe('FILTRO_DE_CAJA', () => {
  it('es el mismo criterio, para la consulta: con cierre o anotado en el turno', () => {
    expect(FILTRO_DE_CAJA).toBe('cierre_id.not.is.null,anotado_en_el_turno.eq.true');
  });
});

describe('marcaDeCaja', () => {
  it('dice el turno y el día cuando se sabe', () => {
    expect(marcaDeCaja({ cierre_id: 'c1', turno: 1, fecha: '2026-11-21' })).toBe(
      'De caja · Mediodía 21/11',
    );
    expect(
      marcaDeCaja({ cierre_id: null, anotado_en_el_turno: true, turno: 2, fecha: '2026-11-21' }),
    ).toBe('De caja · Noche 21/11');
  });

  it('los de antes del turno dicen solo De caja', () => {
    expect(marcaDeCaja({ cierre_id: 'c1', turno: null, fecha: '2026-10-05' })).toBe('De caja');
  });

  it('un gasto común no lleva marca', () => {
    expect(marcaDeCaja({ cierre_id: null, turno: null, fecha: '2026-11-21' })).toBeNull();
  });
});
