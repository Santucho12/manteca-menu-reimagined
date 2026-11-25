import { describe, expect, it } from 'vitest';
import { filasVisibles, textoDelDesplegable } from './desplegable';

const cinco = ['a', 'b', 'c', 'd', 'e'];

describe('filasVisibles', () => {
  it('cerrado muestra las primeras 3', () => {
    expect(filasVisibles(cinco, false)).toEqual(['a', 'b', 'c']);
  });

  it('abierto muestra todas', () => {
    expect(filasVisibles(cinco, true)).toEqual(cinco);
  });

  it('con 3 o menos muestra todas aunque este cerrado', () => {
    expect(filasVisibles(['a', 'b'], false)).toEqual(['a', 'b']);
  });
});

describe('textoDelDesplegable', () => {
  it('cerrado dice cuantas hay en total', () => {
    expect(textoDelDesplegable(12, false)).toBe('Ver todas (12)');
  });

  it('abierto ofrece volver a cerrarlo', () => {
    expect(textoDelDesplegable(12, true)).toBe('Ver menos');
  });

  it('con 3 o menos no hay nada que desplegar', () => {
    expect(textoDelDesplegable(3, false)).toBeNull();
  });
});
