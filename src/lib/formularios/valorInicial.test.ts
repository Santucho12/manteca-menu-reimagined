import { describe, expect, it } from 'vitest';
import { opcionConValorInicial } from './valorInicial';

// Pedido 167: el turno del cierre le pasaba a cada opción el valor inicial de un campo de texto, y
// React avisaba que tenía value y defaultValue juntos.
describe('opcionConValorInicial', () => {
  it('cada opción lleva su propio valor, sin el valor inicial del campo', () => {
    const opcion = opcionConValorInicial({ name: 'turno', defaultValue: '1' }, '2');
    expect(opcion).toEqual({ name: 'turno', value: '2', defaultChecked: false });
  });

  it('arranca marcada la opción del valor inicial', () => {
    const opcion = opcionConValorInicial({ name: 'turno', defaultValue: '1' }, '1');
    expect(opcion.defaultChecked).toBe(true);
  });

  it('sin valor inicial, ninguna arranca marcada', () => {
    expect(opcionConValorInicial({ name: 'turno' }, '1').defaultChecked).toBe(false);
  });
});
