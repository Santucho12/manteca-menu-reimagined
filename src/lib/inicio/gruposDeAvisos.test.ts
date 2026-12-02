import { describe, expect, it } from 'vitest';
import { gruposDeAvisos, pestanasDeAvisos } from './gruposDeAvisos';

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
    expect(grupos.map((g) => g.titulo)).toEqual(['Ventas', 'Caja', 'Gastos', 'Usuarios']);
    expect(grupos[2]!.avisos.map((a) => a.texto)).toEqual(['g1', 'g2']);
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

describe('pestanasDeAvisos', () => {
  it('muestra todos los módulos, con el nombre y el orden del menú lateral (pedido 134)', () => {
    const pestanas = pestanasDeAvisos([aviso('/admin/gastos'), aviso('/admin/gastos?x=1')]);
    expect(pestanas.map((p) => [p.titulo, p.cantidad])).toEqual([
      ['Ventas', 0],
      ['Caja', 0],
      ['Gastos', 2],
      ['Costos', 0],
      ['Proveedores', 0],
      ['Materia prima', 0],
      ['Menú', 0],
      ['Usuarios', 0],
    ]);
  });

  it('Otros aparece solo si tiene algo', () => {
    expect(pestanasDeAvisos([aviso('/admin/otra')]).at(-1)).toMatchObject({
      titulo: 'Otros',
      cantidad: 1,
    });
  });
});
