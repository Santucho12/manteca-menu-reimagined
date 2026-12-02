import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AYUDAS } from '@/lib/panel/ayudas';

// Santiago, 2026-11-29 (pedido 171): Próximos pagos y Gastos fijos, en una sola tabla con tres
// botones: Por vencer (de entrada), Gastos fijos y Otros gastos.
const leer = (archivo: string) => readFileSync(`src/app/admin/(panel)/gastos/${archivo}`, 'utf8');

describe('la tabla de Próximos pagos', () => {
  it('es una sola, con tres botones, y el bloque de Gastos fijos de abajo ya no está', () => {
    const pagina = leer('page.tsx');
    expect(pagina).toContain('<ProximosPagos');
    expect(pagina).not.toContain('TablaDeFijos');
    const tabla = leer('Proximos.tsx');
    expect(tabla).toContain('<SelectorDePorPagar');
    for (const boton of ["'Por vencer'", "'Gastos fijos'", "'Otros gastos'"]) {
      expect(tabla).toContain(boton);
    }
  });

  it('un fijo pausado dice Pausado y no ofrece pagarlo', () => {
    const tabla = leer('Proximos.tsx');
    expect(tabla).toContain('item.pausado');
    expect(tabla).toContain('Pausado');
  });

  // Santiago, 2026-11-30 (pedido 205): una compra dice a quién y qué, no solo «Compra».
  it('lo por pagar de una compra muestra sus artículos debajo del nombre', () => {
    expect(leer('Proximos.tsx')).toContain('i.productos');
    expect(readFileSync('src/lib/gastos/pagos.ts', 'utf8')).toContain('conSuCompra(');
  });

  it('el «Cómo funciona» cuenta los tres botones', () => {
    const temas = AYUDAS.gastos.temas.flatMap((tema) => tema.puntos).join(' ');
    for (const boton of ['Por vencer', 'Gastos fijos', 'Otros gastos']) {
      expect(temas).toContain(boton);
    }
    expect(temas).not.toContain('Gastos fijos lista cada uno');
  });
});
