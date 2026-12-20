import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Supabase devuelve como mucho 1000 filas por respuesta y corta el resto sin avisar: pedir 5000 de
// una parece que alcanza y no alcanza (pedido 238). Lo que puede pasar de 1000 va con `todas`.
const MAXIMO = 1000;

function limitesPasados(archivo: string): string[] {
  const texto = readFileSync(archivo, 'utf8');
  return [...texto.matchAll(/\.limit\(([\d_]+)\)/g)]
    .filter((m) => Number(m[1]!.replaceAll('_', '')) > MAXIMO)
    .map((m) => `${archivo}: ${m[0]}`);
}

describe('las lecturas de la base', () => {
  it('ninguna pide de una más filas de las que Supabase devuelve', () => {
    const archivos = globSync('src/**/*.{ts,tsx}');
    expect(archivos.length).toBeGreaterThan(100);
    expect(archivos.flatMap(limitesPasados)).toEqual([]);
  });
});
