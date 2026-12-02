import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COLOR_DE_REPORTE, COLORES_DE_LOS_DIEZ } from './coloresDeGraficos';

// Los gráficos usan varios colores, no solo el azul de marca (Santiago, 2026-11-19, pedido 101).
const css = readFileSync('src/app/admin/panel.css', 'utf8');

describe('los colores de los gráficos de reportes', () => {
  it('lo que entra va en verde y lo que sale en rojo', () => {
    expect(COLOR_DE_REPORTE.ventas).toBe('#10b981');
    expect(COLOR_DE_REPORTE.productos).toBe('#10b981');
    expect(COLOR_DE_REPORTE.gastos).toBe('#f43f5e');
    expect(COLOR_DE_REPORTE.gastosPorPeriodo).toBe('#f43f5e');
  });

  it('categorías, tipos de venta y caja llevan cada uno su color', () => {
    const otros = [COLOR_DE_REPORTE.categorias, COLOR_DE_REPORTE.tipos, COLOR_DE_REPORTE.caja];
    expect(new Set([...otros, '#10b981', '#f43f5e']).size).toBe(5);
  });

  it('ninguno es el azul de marca y todos son de las familias del panel', () => {
    for (const color of Object.values(COLOR_DE_REPORTE)) {
      expect(color).not.toBe('#1e40af');
      expect(css).toContain(`: ${color};`);
    }
  });
});

describe('los colores de los diez que más vendieron (pedido 154)', () => {
  it('cada barra tiene el suyo: los de las tortas y después sus claros, sin repetir', () => {
    expect(COLORES_DE_LOS_DIEZ).toEqual([
      '#8b5cf6',
      '#f97316',
      '#f43f5e',
      '#10b981',
      '#3b82f6',
      '#c4b5fd',
      '#fdba74',
      '#fda4af',
      '#6ee7b7',
      '#93c5fd',
    ]);
    expect(new Set(COLORES_DE_LOS_DIEZ).size).toBe(10);
  });
});
