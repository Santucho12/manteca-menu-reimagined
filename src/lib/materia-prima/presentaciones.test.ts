import { describe, expect, it } from 'vitest';
import { mismaPresentacion, presentacionParecida } from './presentaciones';

describe('presentacionParecida: avisa si ya hay una casi igual', () => {
  const existentes = ['Maple de 30', 'Bolsa de 25 kg'];

  it('encuentra la que solo cambia en mayusculas, tildes, espacios o un "de"', () => {
    expect(presentacionParecida('maple 30', existentes)).toBe('Maple de 30');
    expect(presentacionParecida('  BOLSA DE 25KG ', existentes)).toBe('Bolsa de 25 kg');
  });

  it('una distinta no avisa', () => {
    expect(presentacionParecida('Cajón de 180', existentes)).toBeNull();
    expect(presentacionParecida('Bolsa de 50 kg', existentes)).toBeNull();
  });

  it('vacia no avisa', () => {
    expect(presentacionParecida('  ', existentes)).toBeNull();
  });
});

describe('mismaPresentacion', () => {
  it('compara sin tildes ni mayusculas', () => {
    expect(mismaPresentacion('Cajón de 180', 'cajon 180')).toBe(true);
  });
});
