import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const leer = (archivo: string) => readFileSync(`src/app/admin/(panel)/gastos/${archivo}`, 'utf8');

// Santiago, 2026-11-30 (pedido 186): Pagados se filtra solo por categoría.
describe('los filtros de Pagados', () => {
  it('no hay filtro por tipo de gasto, solo por categoría', () => {
    const pagados = leer('Pagados.tsx');
    expect(pagados).not.toContain('name="tipo"');
    expect(pagados).toContain('name="categoria"');
  });

  it('quien llega a la mercadería desde un aviso la ve elegida en la categoría', () => {
    expect(leer('Pagados.tsx')).toContain('categoriaElegida(filtros, categorias)');
  });

  // Santiago, 2026-11-30 (pedido 187).
  it('«Por categoría» ocupa todo el ancho', () => {
    const pagina = leer('page.tsx');
    const bloque = pagina.slice(
      pagina.lastIndexOf('<Bloque', pagina.indexOf('titulo="Por categoría"')),
      pagina.indexOf('<PorCategoria resumen'),
    );
    expect(bloque).not.toContain('ancho="tercio"');
    expect(bloque).not.toContain('col-span-4');
  });
});
