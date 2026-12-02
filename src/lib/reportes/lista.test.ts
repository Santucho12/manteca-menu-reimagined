import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REPORTES } from './lista';

describe('lista de reportes', () => {
  // De lo general a lo particular (Santiago, 2026-11-28, pedido 162): cómo terminó, cómo se vende
  // y la plata que sale con el control de la caja.
  it('son seis apartados en este orden, cada uno con su ruta y lo que tiene', () => {
    expect(REPORTES.map((r) => [r.ruta, r.titulo])).toEqual([
      ['/admin/reportes/resultado', 'Balance'],
      ['/admin/reportes/ventas', 'Ventas'],
      ['/admin/reportes/cobros', 'Cobros'],
      ['/admin/reportes/productos', 'Productos'],
      ['/admin/reportes/gastos', 'Gastos'],
      ['/admin/reportes/caja', 'Caja y equipo'],
    ]);
    expect(REPORTES.every((r) => r.pregunta.length > 10)).toBe(true);
  });

  it('Caja y equipo no nombra lo que se dejó de cobrar, que se sacó (pedido 160)', () => {
    const caja = REPORTES.find((r) => r.titulo === 'Caja y equipo')!;
    expect(caja.pregunta).not.toContain('dejó de cobrar');
  });

  it('las seis tarjetas van en tres filas de dos, apenas más bajas que el alto de la pantalla', () => {
    const pantalla = readFileSync('src/app/admin/(panel)/reportes/page.tsx', 'utf8');
    expect(pantalla).toContain('grid gap-5 md:grid-cols-2');
    // Santiago, 2026-11-29: apenas menos altas que las que llenaban la pantalla, y a las 13 h, un
    // poco menos todavía: menos alto mínimo, menos relleno y menos espacio adentro.
    expect(pantalla).toContain('min-h-[160px]');
    expect(pantalla).toContain('xl:min-h-[calc((100dvh-20rem)/3)]');
    expect(pantalla).toContain('xl:p-7');
    expect(pantalla).toContain('justify-between gap-5');
  });
});
