import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Santiago, 2026-11-28 (pedido 161): el resumen de la carga del cierre sigue al bajar. Lo fijo
// tiene que ser la columna de la derecha: adentro de una caja de su mismo alto no se mueve.
const carga = readFileSync('src/app/admin/(panel)/caja/Carga.tsx', 'utf8');
const resumen = readFileSync('src/app/admin/(panel)/caja/ResumenDeLaCarga.tsx', 'utf8');

describe('el resumen de la carga del cierre', () => {
  it('la columna de la derecha queda fija al bajar, en la computadora', () => {
    expect(carga).toContain('<div className="self-start xl:sticky xl:top-6 xl:col-span-4">');
  });

  it('la tarjeta no repite lo fijo adentro de su columna', () => {
    expect(resumen).not.toContain('xl:sticky');
  });
});
