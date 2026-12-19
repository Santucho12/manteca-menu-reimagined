import { describe, expect, it } from 'vitest';
import { enlacesDelMarco } from './marco';

const NADA = {
  usuarios: 0,
  caja: 0,
  gastos: 0,
  ventas: 0,
  costos: 0,
  menu: 0,
  'materia-prima': 0,
  proveedores: 0,
};
const insigniaDe = (enlaces: ReturnType<typeof enlacesDelMarco>, clave: string) =>
  enlaces.find((enlace) => enlace.clave === clave)?.insignia;

describe('enlacesDelMarco', () => {
  it('al admin, cada seccion con pendientes le muestra cuantos hay', () => {
    const enlaces = enlacesDelMarco('admin', { ...NADA, usuarios: 2, caja: 1, gastos: 3 });
    expect(insigniaDe(enlaces, 'usuarios')).toBe(2);
    expect(insigniaDe(enlaces, 'caja')).toBe(1);
    expect(insigniaDe(enlaces, 'gastos')).toBe(3);
    expect(enlaces.filter((enlace) => enlace.insignia !== null)).toHaveLength(3);
  });

  it('si no hay pendientes, ningun enlace lleva numero', () => {
    expect(enlacesDelMarco('admin', NADA).every((enlace) => enlace.insignia === null)).toBe(true);
  });

  it('caja ve sus cinco enlaces, sin numero', () => {
    expect(enlacesDelMarco('caja', { ...NADA, usuarios: 3, caja: 2, gastos: 1 })).toEqual([
      { clave: 'vender', href: '/admin/vender', texto: 'Vender', insignia: null },
      { clave: 'ventas', href: '/admin/ventas', texto: 'Ventas', insignia: null },
      { clave: 'caja', href: '/admin/caja', texto: 'Cargar cierre', insignia: null },
      { clave: 'cierres', href: '/admin/caja/mis-cierres', texto: 'Cierres', insignia: null },
      { clave: 'cuenta', href: '/admin/cuenta', texto: 'Mi cuenta', insignia: null },
    ]);
  });
});

describe('las insignias del encargado (pedido 231)', () => {
  it('ve los mismos números que el admin en las secciones a las que entra', () => {
    const enlaces = enlacesDelMarco('encargado', { ...NADA, usuarios: 2, caja: 1, gastos: 3 });
    expect(insigniaDe(enlaces, 'caja')).toBe(1);
    expect(insigniaDe(enlaces, 'gastos')).toBe(3);
    expect(enlaces.map((enlace) => enlace.clave)).not.toContain('usuarios');
  });
});

describe('las insignias de Costos, Materia prima y Proveedores (pedido 120)', () => {
  it('al admin le muestran cuantos casos hay para atender', () => {
    const pendientes = { ...NADA, costos: 1, 'materia-prima': 6, proveedores: 2 };
    const enlaces = enlacesDelMarco('admin', pendientes);
    expect(insigniaDe(enlaces, 'costos')).toBe(1);
    expect(insigniaDe(enlaces, 'materia-prima')).toBe(6);
    expect(insigniaDe(enlaces, 'proveedores')).toBe(2);
  });
});

describe('la insignia de Ventas (pedido 102)', () => {
  it('al admin le cuenta los descuentos grandes y las ventas editadas de hoy', () => {
    const enlaces = enlacesDelMarco('admin', { ...NADA, ventas: 4 });
    expect(enlaces.find((e) => e.clave === 'ventas')?.insignia).toBe(4);
  });
});
