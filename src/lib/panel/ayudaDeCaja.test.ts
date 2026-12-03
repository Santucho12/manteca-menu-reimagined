import { describe, expect, it } from 'vitest';
import { AYUDAS } from './ayudas';

const textoDe = (clave: 'caja' | 'control') => {
  const ayuda = AYUDAS[clave];
  return [ayuda.introduccion, ...ayuda.temas.flatMap((t) => [t.titulo, ...t.puntos])].join(' ');
};

// El módulo como funciona hoy (Santiago, 2026-11-21): la carga en una sola pantalla, el comentario
// al cargar y las acciones rápidas del pedido 105.
describe('la ayuda de Cargar cierre', () => {
  const texto = textoDe('caja');

  it('dice que se carga todo en una sola pantalla y que el comentario es de antes de guardar', () => {
    expect(texto).toContain('en una sola pantalla');
    expect(texto).toContain('El comentario es opcional y se escribe antes de guardar');
  });

  it('explica lo que se anota durante el turno: retiro, ingreso y gasto con la caja', () => {
    expect(texto).toContain('Turno abierto');
    for (const accion of ['Retiro', 'Ingreso', 'Gasto con la caja']) {
      expect(texto).toContain(accion);
    }
    expect(texto).toContain('viene cargado cuando hacés el cierre');
  });

  it('dice que el gasto lleva su categoría y que aparece enseguida en Gastos', () => {
    expect(texto).toContain('lleva su categoría');
    expect(texto).toContain('aparece enseguida en Gastos');
  });

  // Caja ve lo esperado al guardar: la ayuda dice de dónde sale (pedido 214).
  it('explica cómo se calcula lo esperado', () => {
    expect(texto).toContain(
      'Lo esperado en efectivo es el fondo inicial, más las ventas en efectivo y lo que entró, menos los retiros y los gastos con la caja',
    );
    expect(texto).toContain('en los demás medios, las ventas de ese medio');
  });

  it('explica con cuánto queda la caja, los tipos de venta y la traba del cierre', () => {
    expect(texto).toContain('Queda en la caja');
    expect(texto).toContain('Tipos de venta');
    expect(texto).toContain('Vender se traba');
  });
});

describe('la ayuda de Control de cierres', () => {
  const texto = textoDe('control');

  it('explica el turno abierto, lo que se anotó y se sacó, y las ventas del turno', () => {
    expect(texto).toContain('Turno abierto');
    expect(texto).toContain('Se anotó y se sacó');
    expect(texto).toContain('ventas del turno');
  });

  it('el efectivo esperado suma lo que entró a la caja', () => {
    expect(texto).toContain('más lo que entró a la caja');
  });

  it('anular un cierre devuelve lo anotado en el momento y anula lo que se agregó al cerrar', () => {
    expect(texto).toContain('lo anotado en el momento vuelve a quedar anotado');
  });

  it('dice dónde están las horas de cierre y la diferencia aceptada, y que los anulados no figuran', () => {
    expect(texto).toContain('Ajustes de caja');
    expect(texto).toContain('Los cierres anulados no figuran en la lista');
  });
});

describe('la ayuda de Gastos y los gastos de la caja (pedido 105)', () => {
  const texto = AYUDAS.gastos.temas.flatMap((t) => t.puntos).join(' ');

  it('dice que Caja los anota en el momento o en su cierre, con la categoría que eligió', () => {
    expect(texto).toContain('anota Caja en el momento o en su cierre');
    expect(texto).toContain('llevan la categoría que eligió');
  });

  it('dice que su monto se corrige desde la caja, y no que se anula su cierre', () => {
    expect(texto).toContain('se corrige desde la caja o editando su cierre');
    expect(texto).not.toContain('se anula su cierre');
  });
});
