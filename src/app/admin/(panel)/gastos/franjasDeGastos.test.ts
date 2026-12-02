import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Santiago, 2026-11-30 (pedido 198): el encabezado de Pagados va en verde, con letra blanca, para
// distinguirlo de Próximos pagos, que queda blanco (su rojo se sacó). Las filas siguen blancas.
const leer = (ruta: string) => readFileSync(ruta, 'utf8');
const GASTOS = 'src/app/admin/(panel)/gastos';
const pagina = leer(`${GASTOS}/page.tsx`);

describe('las franjas de Gastos', () => {
  it('Pagados, en verde, con el mes, el buscador, la categoría y el total adentro', () => {
    const pagados = pagina.slice(pagina.indexOf('function Pagados('));
    expect(pagados).toContain('franja="bien"');
    const franja = pagados.slice(
      pagados.indexOf('bajoElTitulo={'),
      pagados.indexOf('<Desplegable'),
    );
    for (const pieza of ['<Buscador', '<FiltrosDePagados', 'cantidadDeResultados(']) {
      expect(franja).toContain(pieza);
    }
  });

  it('Próximos pagos, sin franja', () => {
    const proximos = pagina.slice(pagina.indexOf('titulo="Próximos pagos"'));
    expect(proximos.slice(0, proximos.indexOf('<ProximosPagos'))).not.toContain('franja=');
  });

  it('la franja usa el color fuerte de su tono, y lo de adentro se lee sobre el color', () => {
    expect(leer('src/components/bento/Grilla.tsx')).toContain('TONOS[franja].fuerte');
    expect(leer(`${GASTOS}/Pagados.tsx`)).toContain('sobreColor');
    expect(leer('src/components/bento/Filtros.tsx')).toContain('sobreColor');
  });
});
