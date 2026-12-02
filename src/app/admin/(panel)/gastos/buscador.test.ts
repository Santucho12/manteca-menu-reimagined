import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AYUDAS } from '@/lib/panel/ayudas';

// Santiago, 2026-11-29 (pedido 173): Pagados tiene buscador.
const pagina = readFileSync('src/app/admin/(panel)/gastos/page.tsx', 'utf8');

describe('el buscador de Pagados', () => {
  it('está en Pagados y, mientras busca, dice que es en todos los meses', () => {
    expect(pagina).toContain('<Buscador');
    expect(pagina).toContain('etiqueta="Buscar un gasto"');
    expect(pagina).toContain('En todos los meses');
  });

  it('cambiar el tipo o la categoría no borra lo buscado', () => {
    const pagados = readFileSync('src/app/admin/(panel)/gastos/Pagados.tsx', 'utf8');
    expect(pagados).toContain('ocultos.q = filtros.busqueda');
  });

  it('el «Cómo funciona» lo cuenta', () => {
    const temas = AYUDAS.gastos.temas.flatMap((tema) => tema.puntos).join(' ');
    expect(temas).toContain('Buscar un gasto');
  });
});
