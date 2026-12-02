import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Santiago, 2026-11-29 (pedido 165): los puntos de miles se ponen solos al escribir un número
// que puede llegar a miles, no solo en los montos con $.
const leer = (ruta: string) => readFileSync(`src/app/admin/(panel)/${ruta}`, 'utf8');

describe('los puntos de miles se ponen solos', () => {
  it('el cierre de caja ya no pide la cantidad de ventas de cada tipo (pedido 166)', () => {
    const carga = leer('caja/PartesDeLaCarga.tsx');
    expect(carga).not.toContain('Ventas en');
    expect(carga).not.toContain('control-${i}-cantidad');
  });

  it('en los precios del menú: ya no hay campos de precio con los puntos apagados', () => {
    expect(leer('menu/productos/CamposDelProducto.tsx')).not.toContain('miles={false}');
    expect(leer('menu/categorias/FormasDeVenta.tsx')).not.toContain('miles={false}');
  });

  it('en los gramos o las unidades de una forma de venta', () => {
    const formas = leer('menu/categorias/FormasDeVenta.tsx');
    const campo = formas.slice(formas.indexOf("'¿Cuántos gramos?'") - 200);
    expect(campo.slice(0, 400)).toContain('miles');
  });

  it('en Vender: el precio a mano y los gramos de la balanza', () => {
    expect(leer('vender/Cuenta.tsx')).toContain('conPuntosDeMiles(e.target.value)');
    expect(leer('vender/Balanza.tsx')).toContain('conPuntosDeMiles(String(gramos))');
  });
});
