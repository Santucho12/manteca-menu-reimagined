import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AYUDAS } from '@/lib/panel/ayudas';

const leer = (archivo: string) => readFileSync(`src/app/admin/(panel)/gastos/${archivo}`, 'utf8');
const ventana = leer('Categorias.tsx');
const lista = leer('ListaDeCategorias.tsx');
const formulario = leer('FormularioDeCategoria.tsx');

// Pedido 191: tarjetas en dos columnas y el formulario en su propia vista.
describe('la lista de la ventana de Categorías', () => {
  it('pone «Nueva categoría» arriba de las tarjetas', () => {
    expect(lista.indexOf('Nueva categoría')).toBeGreaterThan(-1);
    expect(lista.indexOf('Nueva categoría')).toBeLessThan(lista.indexOf('<Tarjetas'));
  });

  it('va en dos columnas, y en una en el celular', () => {
    expect(lista).toContain('grid gap-2.5 sm:grid-cols-2');
  });

  it('las desactivadas van aparte y la del sistema no se puede tocar', () => {
    expect(lista).toContain('Desactivadas');
    expect(lista).toContain('<Lock');
    expect(lista).toContain('Del sistema');
  });
});

describe('el formulario de una categoría', () => {
  it('reemplaza a la lista, con «Volver»', () => {
    expect(ventana).toContain('<VistaDeCategoria');
    expect(formulario).toContain('Volver');
  });

  // Pedido 169: la base no deja desactivar la Mercadería (PG213) y el interruptor se ofrecía igual.
  it('ofrece el interruptor de desactivar solo en las categorías que se pueden desactivar', () => {
    expect(formulario).toContain('seDesactiva(categoria) ? <EstadoDeCategoria');
  });

  // Santiago, 2026-11-30 (pedido 193): no se pregunta si es fijo.
  it('no pregunta si la categoría es un gasto fijo, ni la marca', () => {
    expect(formulario).not.toContain('fijo en el Balance');
    expect(lista).not.toContain('Fijo en el Balance');
  });

  it('el «Cómo funciona» tampoco', () => {
    const temas = AYUDAS.gastos.temas.flatMap((tema) => tema.puntos).join(' ');
    expect(temas).not.toContain('fijo en el Balance');
  });
});

describe('el «Cómo funciona» de las categorías', () => {
  it('cuenta que se toca una para cambiarla o desactivarla', () => {
    const temas = AYUDAS.gastos.temas.flatMap((tema) => tema.puntos).join(' ');
    expect(temas).toContain('Nueva categoría');
    expect(temas).toContain('Tocá una para renombrarla');
  });
});
