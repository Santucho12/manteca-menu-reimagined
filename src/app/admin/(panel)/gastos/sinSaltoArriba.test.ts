import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const leer = (ruta: string) => readFileSync(ruta, 'utf8');
const GASTOS = 'src/app/admin/(panel)/gastos/';

// Santiago, 2026-11-30 (pedido 188): filtrar o cambiar de mes no tiene que mandar arriba de todo.
describe('filtrar sin que la pantalla salte arriba', () => {
  it('los filtros de todo el panel dejan la página donde estaba', () => {
    expect(leer('src/components/bento/Filtros.tsx')).toContain('scroll={false}');
  });

  // Desde el pedido 199 las flechas son una pieza, que comparten Pagados y Compras.
  it('las flechas del mes de Pagados y de Compras también', () => {
    const flechas = leer('src/components/bento/MesDeLaLista.tsx');
    expect(flechas.match(/scroll=\{false\}/g)).toHaveLength(2);
    expect(leer(`${GASTOS}Pagados.tsx`)).toContain('<MesDeLaLista');
    expect(leer('src/app/admin/(panel)/compras/page.tsx')).toContain('<MesDeLaLista');
  });
});

// Santiago, 2026-11-30 (pedido 189).
describe('la ventana de una categoría', () => {
  it('muestra sus gastos, sin botón para filtrar la lista', () => {
    const fuente = leer(`${GASTOS}PorCategoria.tsx`);
    expect(fuente).not.toContain('Ver solo esta categoría en la lista');
    expect(fuente).not.toContain('Ver todos los gastos');
  });
});
