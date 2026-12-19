import { describe, expect, it } from 'vitest';
import {
  destinoDe,
  enlacesDelPanel,
  estadoDeAcceso,
  puedeEntrar,
  requiereSesion,
  type EstadoDeAcceso,
  type Pagina,
  type PerfilDeAcceso,
} from './estados';

const perfil: PerfilDeAcceso = {
  id: 'id',
  nombre: 'Ana',
  email: 'ana@manteca.test',
  rol: 'caja',
  activo: true,
  debe_cambiar_contrasena: false,
};

describe('estadoDeAcceso', () => {
  it('sin perfil no hay sesion', () => {
    expect(estadoDeAcceso(null)).toBe('sin-sesion');
  });

  it('desactivado pesa mas que el rol y que el cambio obligado', () => {
    const desactivado = {
      ...perfil,
      rol: 'admin',
      activo: false,
      debe_cambiar_contrasena: true,
    } as const;
    expect(estadoDeAcceso(desactivado)).toBe('desactivado');
  });

  it('el cambio obligado pesa mas que el rol', () => {
    expect(estadoDeAcceso({ ...perfil, rol: 'admin', debe_cambiar_contrasena: true })).toBe(
      'cambiar-contrasena',
    );
  });

  it.each(['invitado', 'caja', 'encargado', 'admin'] as const)(
    'activo, el estado es el rol %s',
    (rol) => {
      expect(estadoDeAcceso({ ...perfil, rol })).toBe(rol);
    },
  );
});

describe('destinoDe', () => {
  it.each<[EstadoDeAcceso, Pagina, string | null]>([
    ['sin-sesion', 'publica', null],
    ['desactivado', 'publica', null],
    ['admin', 'publica', '/admin'],
    ['cambiar-contrasena', 'publica', '/admin'],
    ['sin-sesion', 'panel', '/admin/ingresar'],
    ['sin-sesion', 'admin', '/admin/ingresar'],
    ['desactivado', 'panel', '/admin/salir?motivo=desactivada'],
    ['desactivado', 'admin', '/admin/salir?motivo=desactivada'],
    ['cambiar-contrasena', 'panel', '/admin/cambiar-contrasena'],
    ['cambiar-contrasena', 'admin', '/admin/cambiar-contrasena'],
    ['cambiar-contrasena', 'cambiar-contrasena', null],
    ['admin', 'cambiar-contrasena', '/admin'],
    ['invitado', 'panel', null],
    ['invitado', 'cuenta', '/admin'],
    ['invitado', 'admin', '/admin'],
    ['encargado', 'cuenta', null],
    ['caja', 'panel', null],
    ['caja', 'cuenta', null],
    ['caja', 'admin', '/admin'],
    ['caja', 'caja', null],
    ['admin', 'caja', null],
    ['invitado', 'caja', '/admin'],
    ['encargado', 'caja', null],
    ['encargado', 'encargado', null],
    ['encargado', 'admin', '/admin'],
    ['admin', 'encargado', null],
    ['caja', 'encargado', '/admin'],
    ['invitado', 'encargado', '/admin'],
    ['admin', 'panel', null],
    ['admin', 'cuenta', null],
    ['admin', 'admin', null],
  ])('%s pidiendo una pagina %s va a %s', (estado, pagina, destino) => {
    expect(destinoDe(estado, pagina)).toBe(destino);
  });
});

describe('puedeEntrar', () => {
  it('dice lo mismo que destinoDe: sirve para mostrar o no un botón', () => {
    expect(puedeEntrar('encargado', 'encargado')).toBe(true);
    expect(puedeEntrar('encargado', 'admin')).toBe(false);
    expect(puedeEntrar('admin', 'admin')).toBe(true);
    expect(puedeEntrar('caja', 'encargado')).toBe(false);
    expect(puedeEntrar('sin-sesion', 'panel')).toBe(false);
  });
});

describe('requiereSesion', () => {
  it.each<[string, boolean]>([
    ['/admin', true],
    ['/admin/usuarios', true],
    ['/admin/cuenta', true],
    ['/admin/salir', true],
    ['/admin/ingresar', false],
    ['/admin/registro', false],
    ['/', false],
    ['/administracion', false],
  ])('%s exige sesion: %s', (ruta, exige) => {
    expect(requiereSesion(ruta)).toBe(exige);
  });
});

describe('enlacesDelPanel', () => {
  // Cuatro grupos, la opcion 2 que eligio Santiago (2026-11-20, pedido 102).
  it('el admin ve sus secciones agrupadas: Dia a dia, Plata, Mercaderia y Ajustes, y Mi cuenta aparte', () => {
    const enlaces = enlacesDelPanel('admin');
    expect(enlaces.map((enlace) => enlace.texto)).toEqual([
      'Inicio',
      'Ventas',
      'Caja',
      'Gastos',
      'Costos',
      'Reportes',
      'Compras',
      'Proveedores',
      'Materia prima',
      'Menú',
      'Usuarios',
      'Auditoría',
      'Mi cuenta',
    ]);
    expect(enlaces.map((enlace) => enlace.grupo)).toEqual([
      'Día a día',
      'Día a día',
      'Día a día',
      'Plata',
      'Plata',
      'Plata',
      'Mercadería',
      'Mercadería',
      'Mercadería',
      'Ajustes',
      'Ajustes',
      'Ajustes',
      undefined,
    ]);
  });

  it('el encargado ve lo mismo que el admin, sin Reportes ni Usuarios (pedido 231)', () => {
    const sinLoDelAdmin = enlacesDelPanel('admin').filter(
      ({ clave }) => clave !== 'reportes' && clave !== 'usuarios',
    );
    expect(enlacesDelPanel('encargado')).toEqual(sinLoDelAdmin);
    expect(sinLoDelAdmin).toHaveLength(11);
  });

  // Los cierres son los de todo el local, no solo los suyos (pedido 231).
  it('caja ve Vender primero, después Ventas, Cargar cierre, Cierres y Mi cuenta', () => {
    expect(enlacesDelPanel('caja').map(({ href, texto }) => [href, texto])).toEqual([
      ['/admin/vender', 'Vender'],
      ['/admin/ventas', 'Ventas'],
      ['/admin/caja', 'Cargar cierre'],
      ['/admin/caja/mis-cierres', 'Cierres'],
      ['/admin/cuenta', 'Mi cuenta'],
    ]);
    // Compras vuelve a ser una sección, solo del admin (pedido 199; el 118 la había sacado).
    expect(enlacesDelPanel('caja').map((enlace) => enlace.clave)).not.toContain('compras');
    expect(enlacesDelPanel('admin').find((enlace) => enlace.clave === 'caja')?.href).toBe(
      '/admin/caja/control',
    );
  });

  it.each(['invitado', 'sin-sesion'] as const)('%s no ve enlaces', (estado) => {
    expect(enlacesDelPanel(estado)).toEqual([]);
  });
});
