import { describe, expect, it } from 'vitest';
import { textosDeLaFicha } from './ficha';

const gasto = { fecha: '2026-12-20', anulado: false, es_nota_de_credito: false };
const nota = { ...gasto, es_nota_de_credito: true };

describe('los textos de la ficha de un gasto', () => {
  it('un gasto se corrige o se anula', () => {
    expect(textosDeLaFicha(gasto, false)).toEqual({
      titulo: 'Gasto del 20/12/2026',
      subtitulo: 'Corregilo o anulalo con un motivo.',
      anular: { titulo: 'Anular el gasto', aviso: 'Gasto anulado' },
    });
    expect(textosDeLaFicha(gasto, true).anular.titulo).toBe('Anular el gasto y lo que vino');
    expect(textosDeLaFicha({ ...gasto, anulado: true }, false).subtitulo).toBe(
      'Anulado: no cuenta en los totales.',
    );
  });

  // Santiago, 2026-12-20 (pedido 238): la nota se veía como un gasto y al guardarla se daba vuelta.
  it('una nota de crédito se nombra como tal y solo se anula', () => {
    expect(textosDeLaFicha(nota, false)).toEqual({
      titulo: 'Nota de crédito del 20/12/2026',
      subtitulo: 'Saldo a favor del proveedor. Si está mal, anulala y cargá la correcta.',
      anular: { titulo: 'Anular la nota de crédito', aviso: 'Nota de crédito anulada' },
    });
    expect(textosDeLaFicha({ ...nota, anulado: true }, false).subtitulo).toBe(
      'Anulada: ya no es saldo a favor.',
    );
  });
});
