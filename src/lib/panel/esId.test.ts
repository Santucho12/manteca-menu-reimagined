import { describe, expect, it } from 'vitest';
import { esId } from './esId';

describe('esId', () => {
  it('acepta el id de una fila', () => {
    expect(esId('2c2e996a-2197-4c38-add7-c4b0105f7073')).toBe(true);
  });

  it('rechaza lo que no es un id, como un enlace mal copiado', () => {
    expect(esId('nueva')).toBe(false);
    expect(esId('')).toBe(false);
    expect(esId('2c2e996a-2197-4c38-add7')).toBe(false);
  });
});
