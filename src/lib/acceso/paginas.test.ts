import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Cada pantalla y cada acción del panel dice qué rol pide. Esta lista es lo que queda solo para
// el admin (Santiago, 2026-12-18, pedido 231): lo demás lo opera también el encargado.
const PANEL = join(process.cwd(), 'src/app/admin/(panel)');
const PAGINA = /exigirPagina(?:YLeer|ConLectura)?\(\s*'([\w-]+)'/;
const ACCION = /export async function (\w+)\([^]*?ejecutarAccion\(\s*'([\w-]+)'/g;

const archivos = (readdirSync(PANEL, { recursive: true }) as string[])
  .map((archivo) => archivo.replaceAll('\\', '/'))
  .filter((archivo) => /(^|\/)(page\.tsx|acciones[\w-]*\.ts)$/.test(archivo));

const leer = (archivo: string) => readFileSync(join(PANEL, archivo), 'utf8');
const paginas = archivos
  .filter((archivo) => archivo.endsWith('page.tsx'))
  .map((archivo) => ({ que: archivo, pide: PAGINA.exec(leer(archivo))?.[1] }));
const acciones = archivos
  .filter((archivo) => archivo.endsWith('.ts'))
  .flatMap((archivo) =>
    [...leer(archivo).matchAll(ACCION)].map(([, que, pide]) => ({ que: que!, pide })),
  );
const lasQuePiden = (lista: { que: string; pide?: string }[], rol: string) =>
  lista
    .filter(({ pide }) => pide === rol)
    .map(({ que }) => que)
    .sort();

describe('lo que pide cada pantalla y cada acción del panel', () => {
  it('ninguna se queda sin pedir un rol, salvo las direcciones viejas, que redirigen', () => {
    const sinRol = paginas.filter(({ pide }) => !pide).map(({ que }) => que);
    expect(sinRol.sort()).toEqual([
      'reportes/categorias/page.tsx',
      'reportes/ganancia/page.tsx',
      'reportes/gastos-por-periodo/page.tsx',
      'reportes/tipos/page.tsx',
    ]);
    for (const archivo of sinRol) expect(leer(archivo)).toContain('redirect(rutaNueva(');
    expect(acciones.length).toBeGreaterThan(50);
  });

  it('solo del admin: Usuarios, Reportes, los recargos y los tipos de venta', () => {
    expect(lasQuePiden(paginas, 'admin')).toEqual([
      'costos/ajustes/page.tsx',
      'reportes/caja/page.tsx',
      'reportes/cobros/page.tsx',
      'reportes/gastos/page.tsx',
      'reportes/page.tsx',
      'reportes/productos/page.tsx',
      'reportes/resultado/page.tsx',
      'reportes/ventas/page.tsx',
      'usuarios/page.tsx',
      'ventas/canales/[id]/page.tsx',
      'ventas/canales/page.tsx',
    ]);
  });

  it('solo del admin: las cuentas y los ajustes del sistema', () => {
    expect(lasQuePiden(acciones, 'admin')).toEqual([
      'borrarCanalDesdeElPanel',
      'cambiarControlDeCanalDesdeElPanel',
      'cambiarDiferenciaGrandeDesdeElPanel',
      'cambiarEstadoDeCanalDesdeElPanel',
      'cambiarEstadoDeCategoriaDesdeElPanel',
      'cambiarHorasDesdeElPanel',
      'cambiarToleranciaDesdeElPanel',
      'corregirCuenta',
      'crearCanalDesdeElPanel',
      'crearCategoriaDesdeElPanel',
      'darRol',
      'desactivarCuenta',
      'editarCanalDesdeElPanel',
      'editarCategoriaDesdeElPanel',
      'guardarMargenesDesdeElPanel',
      'guardarPackagingDesdeElPanel',
      'ordenarCanalesDesdeElPanel',
      'reactivarCuenta',
      'resetearContrasenaDe',
    ]);
  });

  it('la caja vende, corrige, anula, anota en la caja y carga su cierre', () => {
    expect(lasQuePiden(acciones, 'caja')).toEqual([
      'anotarMovimientoDesdeElPanel',
      'anularMovimientoDesdeElPanel',
      'anularVentaDesdeElPanel',
      'descartarLaVenta',
      'editarVentaDesdeElPanel',
      'guardarCierreDesdeElPanel',
      'venderDesdeElMostrador',
    ]);
    expect(lasQuePiden(paginas, 'caja')).toEqual([
      'caja/cierres/[id]/page.tsx',
      'caja/mis-cierres/page.tsx',
      'caja/page.tsx',
      'vender/page.tsx',
      'ventas/[id]/editar/page.tsx',
      'ventas/[id]/page.tsx',
      'ventas/page.tsx',
    ]);
  });
});
