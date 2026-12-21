import { describe, expect, it } from 'vitest';
import {
  enlaceDeAuditoria,
  filtrosDeAuditoria,
  opcionesDeAccion,
  opcionesDeModulo,
  tablasDe,
} from './pantalla';

const HOY = '2026-10-09';
const PERSONA = '7a2d2f1b-3c2e-4d2f-8b7c-2a3b4c5d6e7f';

describe('filtrosDeAuditoria', () => {
  it('por defecto, hoy y los seis dias anteriores', () => {
    expect(filtrosDeAuditoria({}, HOY)).toEqual({
      desde: '2026-10-03',
      hasta: '2026-10-09',
      persona: null,
      modulo: null,
      accion: null,
      pagina: 1,
    });
  });

  it('lee persona, el sistema, modulo y accion; ignora lo inventado', () => {
    expect(
      filtrosDeAuditoria({ persona: PERSONA, modulo: 'gastos', accion: 'anulacion' }, HOY),
    ).toMatchObject({ persona: PERSONA, modulo: 'gastos', accion: 'anulacion' });
    expect(filtrosDeAuditoria({ persona: 'sistema' }, HOY).persona).toBe('sistema');
    const raro = filtrosDeAuditoria({ persona: 'x', modulo: 'nada', accion: 'borrado' }, HOY);
    expect([raro.persona, raro.modulo, raro.accion]).toEqual([null, null, null]);
  });
});

describe('enlaceDeAuditoria', () => {
  it('solo con lo que cambio', () => {
    const filtros = { ...filtrosDeAuditoria({}, HOY), modulo: 'caja' as const, pagina: 2 };
    expect(enlaceDeAuditoria(filtros, HOY)).toBe('/admin/auditoria?modulo=caja&pagina=2');
    expect(enlaceDeAuditoria(filtrosDeAuditoria({}, HOY), HOY)).toBe('/admin/auditoria');
  });
});

describe('tablasDe', () => {
  it('las tablas de cada modulo', () => {
    expect(tablasDe('caja')).toEqual([
      'cierres_de_caja',
      'retiros_de_caja',
      'ingresos_de_caja',
      'movimientos_de_caja',
      'configuracion_de_caja',
      'controles_de_cierre',
      'dias_sin_abrir',
      'postergaciones_de_cierre',
    ]);
    expect(tablasDe('menu')).toContain('precios');
    expect(tablasDe('materia_prima')).toEqual(['insumos', 'formas_de_compra']);
    expect(tablasDe('compras')).toEqual(['compras', 'renglones_de_compra']);
    expect(tablasDe('costos')).toEqual([
      'recetas',
      'renglones_de_receta',
      'renglones_de_preparacion',
      'costos_de_presentacion',
      'configuracion_de_costos',
    ]);
    expect(tablasDe('gastos')).toContain('gastos_por_pagar');
    expect(tablasDe('ventas')).toEqual([
      'ventas',
      'renglones_de_venta',
      'pagos_de_venta',
      'canales_de_venta',
      'ventas_sin_mandar',
    ]);
  });
});

describe('opciones de los filtros', () => {
  it('modulos y acciones, con su nombre', () => {
    expect(opcionesDeModulo('admin')).toContainEqual({ valor: 'gastos', texto: 'Gastos' });
    expect(opcionesDeAccion()).toContainEqual({
      valor: 'reseteo_de_contrasena',
      texto: 'Reseteo de contraseña',
    });
  });

  // Pedido 243: el encargado no entra a Usuarios, y en Auditoría tampoco ve las cuentas.
  it('al encargado no le ofrece Usuarios', () => {
    const modulos = (rol: 'admin' | 'encargado') => opcionesDeModulo(rol).map((o) => o.valor);
    expect(modulos('admin')).toContain('usuarios');
    expect(modulos('encargado')).not.toContain('usuarios');
    expect(modulos('encargado')).toContain('costos');
  });

  it('el filtro de accion ofrece la subida del Excel, y la URL la acepta', () => {
    expect(opcionesDeAccion()).toContainEqual({ valor: 'importacion', texto: 'Subida del Excel' });
    expect(filtrosDeAuditoria({ accion: 'importacion' }, HOY).accion).toBe('importacion');
  });
});
