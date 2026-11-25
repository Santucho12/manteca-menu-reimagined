import { describe, expect, it } from 'vitest';
import { avisoDeLoQueQueda, quedaQueSigue } from './quedaQueSigue';

// Santiago, 2026-11-23: lo que queda en la caja se va anotando con el efectivo contado.
describe('quedaQueSigue', () => {
  it('mientras era igual al efectivo contado, sigue al nuevo contado', () => {
    expect(quedaQueSigue('58.000', '58.000', '63.000')).toBe('63.000');
    expect(quedaQueSigue('0', '0', '5')).toBe('5');
    expect(quedaQueSigue('58.000', '58.000,00', '6')).toBe('6');
  });

  it('si se lo cambió a mano, queda como está', () => {
    expect(quedaQueSigue('15.000', '58.000', '63.000')).toBe('15.000');
  });
});

// Santiago, 2026-11-23: si lo que queda no es lo contado, un cartel dice qué quiere decir.
describe('avisoDeLoQueQueda', () => {
  it('más de lo contado: hubo un ingreso', () => {
    expect(avisoDeLoQueQueda('38.000', '40.000')).toBe(
      'Pusiste $2.000,00 más que el efectivo contado: quiere decir que hubo un ingreso.',
    );
  });

  it('menos de lo contado: se retiró plata o se pagó algo', () => {
    expect(avisoDeLoQueQueda('38.000', '30.000')).toBe(
      'Pusiste $8.000,00 menos que el efectivo contado: quiere decir que retiraste plata o pagaste algo.',
    );
  });

  it('nada si es igual o si un monto no se entiende', () => {
    expect(avisoDeLoQueQueda('38.000', '38.000')).toBeNull();
    expect(avisoDeLoQueQueda('38.000', 'abc')).toBeNull();
  });
});
