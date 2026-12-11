import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Cuánto es cada forma de venta lo dice el Menú; en Costos solo se ve (Santiago, 2026-11-24, pedido 112).
describe('los Ajustes de Costos', () => {
  const carpeta = 'src/app/admin/(panel)/costos';
  const formularios = readFileSync(`${carpeta}/ajustes/Formularios.tsx`, 'utf8');
  const pagina = readFileSync(`${carpeta}/ajustes/page.tsx`, 'utf8');

  it('la medida no se carga acá: se ve y lleva a cambiarla en el Menú', () => {
    expect(formularios).not.toContain("register('unidades')");
    expect(formularios).toContain('Cambiar en el Menú');
    expect(pagina).toContain('/admin/menu/categorias/');
  });

  it('cada categoría guarda el packaging de todas sus formas con un solo botón', () => {
    expect(formularios).toContain('register(`formas.${i}.agregado`)');
    expect(formularios).toContain('guardarPackagingDesdeElPanel');
  });

  it('ya no se llaman «Márgenes y unidades»', () => {
    const costos = readFileSync(`${carpeta}/page.tsx`, 'utf8');
    for (const archivo of [pagina, costos]) {
      expect(archivo).not.toContain('Márgenes y unidades');
      expect(archivo).toContain('Recargos y packaging');
    }
  });

  it('cada categoría es una lista compacta: sin el «!» y cada monto dice que es el gasto en packaging (pedido 135)', () => {
    expect(pagina).not.toContain('<Info');
    expect(pagina).toContain('aparte de la receta');
    expect(formularios).not.toContain('info={<Info');
    expect(formularios).toContain('Gasto en packaging');
    expect(pagina).not.toContain('por forma de venta: lo que se suma');
  });
});
