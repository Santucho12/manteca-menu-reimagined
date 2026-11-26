import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Compras dejo de ser una seccion (Santiago, 2026-11-25, pedido 118): nada lleva a /admin/compras.
function archivos(carpeta: string): string[] {
  return readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre);
    return statSync(ruta).isDirectory() ? archivos(ruta) : [ruta];
  });
}

describe('sin la seccion Compras', () => {
  it('ningun archivo de la aplicacion lleva a /admin/compras', () => {
    const conEnlace = archivos('src')
      .filter((ruta) => /\.tsx?$/.test(ruta) && !/\.test\.ts$/.test(ruta))
      .filter((ruta) => readFileSync(ruta, 'utf8').includes('/admin/compras'));
    expect(conEnlace).toEqual([]);
  });
});
