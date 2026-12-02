import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AYUDAS } from '@/lib/panel/ayudas';

// Santiago, 2026-11-29 (pedido 172): lo que no se paga puede volver a por pagar.
const leer = (archivo: string) => readFileSync(`src/app/admin/(panel)/gastos/${archivo}`, 'utf8');

describe('volver a por pagar', () => {
  it('lo quitado dice No se paga y ofrece el botón en lugar de pagarlo', () => {
    const tabla = leer('Proximos.tsx');
    expect(tabla).toContain('item.quitado');
    expect(tabla).toContain('<VolverAPorPagar');
  });

  it('el botón pide la acción del servidor', () => {
    const boton = leer('VolverAPorPagar.tsx');
    expect(boton).toContain('volverAPorPagarDesdeElPanel');
    expect(boton).toContain('Volver a por pagar');
  });

  it('la página lee lo quitado y lo pasa a la tabla', () => {
    const pagina = leer('page.tsx');
    expect(pagina).toContain('quitadosRecientes(cliente, hoy)');
    expect(pagina).toContain('quitados,');
  });

  it('el «Cómo funciona» lo cuenta', () => {
    const temas = AYUDAS.gastos.temas.flatMap((tema) => tema.puntos).join(' ');
    expect(temas).toContain('Volver a por pagar');
  });
});
