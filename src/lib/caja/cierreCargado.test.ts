import { describe, expect, it } from 'vitest';
import { textoDeCierreCargado } from './cierreCargado';

// Santiago, 2026-11-21: con el cierre del turno ya cargado, Cargar cierre no ofrece otro.
describe('textoDeCierreCargado', () => {
  it('dice qué cierre ya está cargado y de qué día', () => {
    expect(textoDeCierreCargado(2, '2026-11-21')).toBe(
      'El cierre de la Noche del 21/11 ya está cargado.',
    );
    expect(textoDeCierreCargado(1, '2026-11-20')).toBe(
      'El cierre del Mediodía del 20/11 ya está cargado.',
    );
  });
});
