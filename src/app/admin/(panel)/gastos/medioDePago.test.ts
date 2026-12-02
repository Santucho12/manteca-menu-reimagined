import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const leer = (ruta: string) => readFileSync(ruta, 'utf8');
const GASTOS = 'src/app/admin/(panel)/gastos/';

// Santiago, 2026-11-30 (pedido 183): la lista del navegador desentonaba con el resto del panel.
describe('el desplegable de Medio de pago', () => {
  it('al marcar como pago y al cargar un gasto o un fijo usa la lista del panel', () => {
    for (const archivo of ['Pago.tsx', 'CamposDelGasto.tsx']) {
      expect(leer(`${GASTOS}${archivo}`)).toContain('<ListaPropia');
      expect(leer(`${GASTOS}${archivo}`)).not.toContain("register('medioDePago')");
      expect(leer(`${GASTOS}${archivo}`)).not.toContain("registro('medioDePago')");
    }
  });

  it('la lista queda por encima de la ventana, y Escape cierra primero la lista', () => {
    const lista = leer('src/components/bento/ListaPropia.tsx');
    expect(lista).toContain('LISTA_DE_OPCIONES');
    expect(lista).toContain('z-[110]');
    expect(leer('src/lib/panel/ventanas.ts')).toContain('!evento.defaultPrevented');
  });
});
