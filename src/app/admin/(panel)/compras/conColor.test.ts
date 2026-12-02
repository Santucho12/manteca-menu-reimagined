import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const leer = (archivo: string) => readFileSync(`src/app/admin/(panel)/compras/${archivo}`, 'utf8');

// Santiago, 2026-11-30 (pedido 200): Compras con la estética de las tarjetas de Costos.
describe('Compras con más color', () => {
  it('arriba van los números del mes, con la tarjeta de Costos, sin el bloque Por proveedor', () => {
    const pagina = leer('page.tsx');
    expect(pagina).toContain('<Cifra');
    expect(pagina).not.toContain('PorProveedor');
    expect(pagina.indexOf('<Cifra')).toBeLessThan(pagina.indexOf('<ListaDeCompras'));
  });

  it('cada proveedor de la lista lleva su inicial en color', () => {
    expect(leer('ListaDeCompras.tsx')).toContain('<InicialDelProveedor');
  });

  // Las iniciales quedan en una columna: un bloque de ancho fijo, centrado, con todo a la izquierda.
  it('las iniciales van alineadas, en un bloque de ancho fijo', () => {
    expect(leer('ListaDeCompras.tsx')).toContain('w-56');
  });
});
