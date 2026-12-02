import { describe, expect, it } from 'vitest';
import { sinAcentos } from './sinAcentos';

// Los buscadores encuentran «Café» escribiendo «cafe» y al revés (Santiago, 2026-11-28).
describe('sinAcentos', () => {
  it('saca tildes y diéresis y pasa a minúscula, como la columna de la base', () => {
    expect(sinAcentos('Café en GRANO')).toBe('cafe en grano');
    expect(sinAcentos('Pingüino Ñandú')).toBe('pinguino nandu');
    expect(sinAcentos('cafe')).toBe('cafe');
  });
});
