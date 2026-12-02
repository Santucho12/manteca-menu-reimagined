import { describe, expect, it } from 'vitest';
import { colorDeLaDiferencia, conDiferencia, tonoSiHay } from './coloresDeCaja';

// Caja y equipo con más color (Santiago, 2026-11-28, pedido 160).
describe('los colores de Caja y equipo', () => {
  it('en Dónde no cierra, lo que falta en rojo y lo que sobra en naranja', () => {
    expect(colorDeLaDiferencia(-170000)).toBe('#f43f5e');
    expect(colorDeLaDiferencia(250000)).toBe('#f97316');
  });

  it('una cuenta lleva su color solo si hay algo; si es cero, gris', () => {
    expect(tonoSiHay(3, 'mal')).toBe('mal');
    expect(tonoSiHay(0, 'mal')).toBe('apagado');
  });
});

describe('Con diferencia, en Por turno', () => {
  it('cuántos, en rojo; ninguno, en verde; sin cierres, nada que decir', () => {
    expect(conDiferencia(24, 3)).toEqual({ texto: '3', tono: 'mal' });
    expect(conDiferencia(24, 0)).toEqual({ texto: 'Ninguno', tono: 'bien' });
    expect(conDiferencia(0, 0)).toEqual({ texto: '—', tono: 'apagado' });
  });
});
