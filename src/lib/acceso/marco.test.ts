import { describe, expect, it } from 'vitest';
import { numeroDeLasSecciones } from './marco';

// Pedido 243: el número de cada sección sale de los mismos avisos de Inicio, no de otra cuenta.
const HOY = '2026-12-21';
const avisos = [
  { texto: 'a', seccion: 'caja', cantidad: 2 },
  { texto: 'b', seccion: 'caja', cantidad: 1 },
  { texto: 'c', seccion: 'gastos', cantidad: 4 },
  // La diferencia grande ya está contada en los cierres con diferencia: no trae sección.
  { texto: 'd' },
];

describe('numeroDeLasSecciones', () => {
  it('suma lo de los avisos de su sección', () => {
    expect(numeroDeLasSecciones(avisos, ['caja'], null, HOY)).toBe(3);
    expect(numeroDeLasSecciones(avisos, ['gastos'], null, HOY)).toBe(4);
  });

  it('sin nada que atender no hay número', () => {
    expect(numeroDeLasSecciones(avisos, ['menu'], null, HOY)).toBeNull();
    expect(numeroDeLasSecciones([], ['caja'], null, HOY)).toBeNull();
  });

  it('«Más» junta lo de las secciones que quedaron adentro', () => {
    expect(numeroDeLasSecciones(avisos, ['caja', 'gastos', 'menu'], null, HOY)).toBe(7);
  });

  it('lo eliminado hoy no cuenta; lo de otro día, sí', () => {
    const eliminado = (dia: string) => ({ dia, textos: ['a'] });
    expect(numeroDeLasSecciones(avisos, ['caja'], eliminado(HOY), HOY)).toBe(1);
    expect(numeroDeLasSecciones(avisos, ['caja'], eliminado('2026-12-20'), HOY)).toBe(3);
  });

  it('un aviso eliminado que ya no está no resta de los demás', () => {
    const viejo = { dia: HOY, textos: ['uno que se resolvió'] };
    expect(numeroDeLasSecciones(avisos, ['caja'], viejo, HOY)).toBe(3);
  });
});
