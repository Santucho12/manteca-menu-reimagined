import { describe, expect, it } from 'vitest';
import { atajosDeLaFecha, etiquetaDeLaFecha, hastaDeLaFecha } from './carga';

const HOY = '2026-11-21';

describe('la fecha de la carga de un gasto', () => {
  it('dice si es cuando se pagó o cuando vence; al editar, solo "Fecha"', () => {
    expect(etiquetaDeLaFecha(true, false)).toBe('Fecha de pago');
    expect(etiquetaDeLaFecha(true, true)).toBe('Fecha en que vence');
    expect(etiquetaDeLaFecha(false, false)).toBe('Fecha');
  });

  it('los atajos miran para atrás si ya se pagó y para adelante si vence; uno de caja no tiene', () => {
    expect(atajosDeLaFecha(HOY, false, false)).toEqual([
      { texto: 'Hoy', fecha: HOY },
      { texto: 'Ayer', fecha: '2026-11-20' },
    ]);
    expect(atajosDeLaFecha(HOY, true, false)).toEqual([
      { texto: 'Hoy', fecha: HOY },
      { texto: 'Mañana', fecha: '2026-11-22' },
    ]);
    expect(atajosDeLaFecha(HOY, false, true)).toEqual([]);
  });

  it('lo pagado y suelto no puede tener fecha futura; lo que vence o se repite, sí', () => {
    expect(hastaDeLaFecha(HOY, { seRepite: 'no', yaPagado: 'si' })).toBe(HOY);
    expect(hastaDeLaFecha(HOY, { seRepite: 'no', yaPagado: 'no' })).toBeUndefined();
    expect(hastaDeLaFecha(HOY, { seRepite: 'mensual', yaPagado: 'si' })).toBeUndefined();
  });
});
