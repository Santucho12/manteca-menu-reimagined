import { describe, expect, it } from 'vitest';
import { gruposDeAvisos } from './gruposDeAvisos';

const aviso = (enlace: string, texto = enlace) => ({ texto, enlace });

// Santiago, 2026-11-21: la ventana de "Para atender" agrupa los avisos por sección.
describe('gruposDeAvisos', () => {
  it('junta los avisos por la sección a la que llevan, en un orden fijo', () => {
    const grupos = gruposDeAvisos([
      aviso('/admin/gastos', 'g1'),
      aviso('/admin/caja/control?x=1', 'c1'),
      aviso('/admin/gastos?pagar=1', 'g2'),
      aviso('/admin/ventas', 'v1'),
      aviso('/admin/usuarios?estado=pendientes', 'u1'),
    ]);
    expect(grupos.map((g) => g.titulo)).toEqual(['Caja', 'Gastos', 'Ventas de hoy', 'Usuarios']);
    expect(grupos[1]!.avisos.map((a) => a.texto)).toEqual(['g1', 'g2']);
  });

  it('lo que no es de una sección conocida va al final, como Otros', () => {
    const grupos = gruposDeAvisos([
      aviso('/admin/otra', 'o'),
      aviso('/admin/costos?filtro=debajo'),
    ]);
    expect(grupos.map((g) => g.titulo)).toEqual(['Costos', 'Otros']);
  });

  it('sin avisos no hay grupos', () => {
    expect(gruposDeAvisos([])).toEqual([]);
  });
});
