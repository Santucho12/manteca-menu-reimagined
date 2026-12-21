import { describe, expect, it } from 'vitest';
import { avisosALaVista } from './avisosALaVista';

const aviso = (n: number) => ({ texto: `a${n}`, enlace: '/' });

describe('avisosALaVista', () => {
  it('muestra los 4 primeros y cuenta los que quedan para "Ver todos"', () => {
    const r = avisosALaVista([1, 2, 3, 4, 5, 6].map(aviso));
    expect(r.visibles.map((a) => a.texto)).toEqual(['a1', 'a2', 'a3', 'a4']);
    expect(r.ocultos).toBe(2);
  });
  it('con 4 o menos no hay "Ver todos"', () => {
    expect(avisosALaVista([1, 2].map(aviso)).ocultos).toBe(0);
  });
});

describe('sinDescartados', () => {
  it('saca los descartados hoy; los de otro día vuelven', async () => {
    const { sinDescartados } = await import('./avisosALaVista');
    const avisos = [1, 2, 3].map(aviso);
    expect(sinDescartados(avisos, { dia: '2026-11-20', textos: ['a2'] }, '2026-11-20')).toEqual([
      aviso(1),
      aviso(3),
    ]);
    expect(sinDescartados(avisos, { dia: '2026-11-19', textos: ['a2'] }, '2026-11-20')).toEqual(
      avisos,
    );
  });
});

describe('conUnDescartado', () => {
  it('suma uno a los de hoy y olvida los de otro día', async () => {
    const { conUnDescartado } = await import('./avisosALaVista');
    const previos = { dia: '2026-11-20', textos: ['a1'] };
    expect(conUnDescartado(previos, aviso(2), '2026-11-20').textos).toEqual(['a1', 'a2']);
    expect(conUnDescartado(previos, aviso(2), '2026-11-21')).toEqual({
      dia: '2026-11-21',
      textos: ['a2'],
    });
  });
});
