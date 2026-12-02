import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Santiago, 2026-11-28: cada apartado de la receta se distingue a simple vista y con aire entre
// ellos. Cuánto rinde y la materia prima son tarjetas propias, separadas, con su ícono de color
// (violeta y naranja); lo que cuesta y deja va en azul, el color del resultado.
const carpeta = 'src/app/admin/(panel)/costos/productos/[id]';
const formulario = readFileSync(`${carpeta}/FormularioDeReceta.tsx`, 'utf8');
const pagina = readFileSync(`${carpeta}/page.tsx`, 'utf8');

describe('los apartados de la receta', () => {
  it('cuánto rinde y la materia prima son tarjetas propias, con su color', () => {
    expect(formulario).toMatch(/titulo=\{titulos\.rinde\}[\s\S]*?tono="violeta"/);
    expect(formulario).toMatch(/titulo=\{titulos\.materiaPrima\}[\s\S]*?tono="naranja"/);
  });

  it('con aire entre las tarjetas y sin encabezado arriba (Santiago lo sacó)', () => {
    expect(formulario).toContain('space-y-6');
    expect(formulario).not.toContain('EncabezadoDeLaReceta');
  });

  it('lo que cuesta y deja va en azul, sin repetir el ícono de la receta', () => {
    expect(formulario).toMatch(/titulo="Lo que cuesta y deja"\s+icono=\{Coins\}\s+tono="azul"/);
    expect(pagina).toContain('bg-blue-50/60 p-4 ring-1 ring-blue-100');
  });

  it('cada insumo en un recuadro suave, no una tarjeta blanca dentro de otra', () => {
    expect(formulario).toContain('rounded-2xl bg-secondary/40 p-4');
    expect(formulario).not.toContain('bg-white p-4 ring-1');
    expect(formulario).not.toContain('bg-orange-50/60');
    expect(formulario).not.toContain('bg-violet-50/60');
  });
});

describe('los campos dentro de cada insumo', () => {
  it('van en blanco, para que se vean sobre el recuadro gris', () => {
    const renglon = formulario.slice(formulario.indexOf('function Renglon'));
    expect(renglon.match(/className="bg-white"/g)?.length).toBe(2);
  });
});
