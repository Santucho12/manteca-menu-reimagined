import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Sin estos archivos, Next muestra sus pantallas en inglés: «This page could not be found» o
// «Application error» (pedido 238). Cada layout raíz tiene la suya, y la de afuera de todo
// atrapa lo que rompe el layout mismo.
const PANTALLAS = [
  'src/app/global-not-found.tsx',
  'src/app/global-error.tsx',
  'src/app/(carta)/error.tsx',
  'src/app/admin/error.tsx',
  'src/app/admin/(panel)/error.tsx',
];

describe('las pantallas de error', () => {
  it('existen todas, en lugar de las de Next', () => {
    expect(PANTALLAS.filter((archivo) => !existsSync(archivo))).toEqual([]);
  });

  it('la de «no existe» está encendida en la configuración', () => {
    expect(readFileSync('next.config.ts', 'utf8')).toMatch(/globalNotFound:\s*true/);
  });
});
