import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Acciones rápidas de la caja (Santiago, 2026-11-21, pedido 105): lo que sale o entra de la caja se
// anota en el momento y viene cargado en el cierre del turno.
const caja = 'src/app/admin/(panel)/caja';
const leer = (ruta: string) => readFileSync(`${caja}/${ruta}`, 'utf8');

describe('el turno abierto', () => {
  const turno = leer('TurnoAbierto.tsx');

  it('ofrece anotar un retiro, un ingreso y un gasto con la caja', () => {
    for (const boton of ['Retiro', 'Ingreso', 'Gasto con la caja']) {
      expect(turno).toMatch(new RegExp(`>\\s+${boton}\\s+<`));
    }
  });

  it('el gasto pide categoría y cada cosa anotada se puede anular', () => {
    expect(turno).toContain('opcionesDeCategoria(categorias)');
    expect(turno).toContain('anularMovimientoDesdeElPanel');
  });

  it('está en la portada del admin (Control de cierres) y en la de Caja (Mis cierres)', () => {
    expect(leer('control/page.tsx')).toContain('<TurnoAbierto');
    expect(leer('mis-cierres/page.tsx')).toContain('<TurnoAbierto');
  });
});

describe('cargar y editar el cierre', () => {
  const carga = leer('Carga.tsx');

  it('trae lo anotado, con un bloque para lo que entró y otro para lo que salió', () => {
    expect(carga).toContain('titulo="Lo que entró"');
    expect(carga).toContain('titulo="Lo que salió"');
    expect(carga).toContain('IngresosDeLaCarga');
  });

  it('el gasto del cierre pide su categoría', () => {
    const salidas = leer('SalidasDeLaCarga.tsx');
    expect(salidas).toContain('opcionesDeCategoria(categorias)');
    expect(salidas).toContain(
      "append({ monto: '', descripcion: '', categoriaId: '', gastoId: '' })",
    );
  });

  it('la pantalla de cargar y la de editar le dan las categorías y lo anotado', () => {
    expect(leer('page.tsx')).toContain('movimientosDelTurno(cliente, fecha, turno)');
    expect(leer('cierres/[id]/editar/page.tsx')).toContain('categorias={categorias}');
  });

  it('lo que entró suma a lo que lleva contado, y el cierre a ciegas no muestra lo del sistema', () => {
    const resumen = leer('ResumenDeLaCarga.tsx');
    expect(resumen).toContain('entradasCentavos');
    expect(resumen).toContain('Solo lo que escribiste: lo del sistema se ve al guardar.');
  });
});

describe('Gastos', () => {
  it('los filtros y los totales de «De la caja» cuentan también lo anotado en el turno', () => {
    for (const ruta of ['src/lib/gastos/consultas.ts', 'src/lib/gastos/resumenPorCategoria.ts']) {
      expect(readFileSync(ruta, 'utf8')).toContain('FILTRO_DE_CAJA');
    }
  });

  it('un gasto anotado en el turno no se anula suelto ni se le cambia el monto desde Gastos', () => {
    const ficha = readFileSync('src/app/admin/(panel)/gastos/[id]/page.tsx', 'utf8');
    expect(ficha).toContain('!esDeCaja(gasto)');
    expect(ficha).toContain('deCaja={esDeCaja(gasto)}');
  });
});
