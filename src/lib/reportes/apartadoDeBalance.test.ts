import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// El orden de Balance (Santiago, 2026-11-29, pedido 163): la cuenta y Además,
// Mes a mes y, abajo de todo, el día por día.
const pantalla = readFileSync('src/app/admin/(panel)/reportes/resultado/page.tsx', 'utf8');
// El bloque en uso: «<Nombre» y después algo que no es una letra (un espacio o un salto de línea).
const lugar = (bloque: string) => pantalla.search(new RegExp(`<${bloque}[^A-Za-z]`));

describe('el orden de Balance', () => {
  it('la cuenta, además, mes a mes y día por día', () => {
    const orden = ['LaCuenta', 'Ademas', 'MesAMes', 'DiaPorDiaDelDueno'].map(lugar);
    expect(orden.every((i) => i > 0)).toBe(true);
    expect([...orden].sort((a, b) => a - b)).toEqual(orden);
  });
});

describe('Balance sin fijos y variables (Santiago, 2026-11-30, pedido 193)', () => {
  it('no separa los gastos', () => {
    expect(pantalla).not.toContain('FijosYVariables');
  });
});
