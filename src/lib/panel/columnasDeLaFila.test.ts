import { describe, expect, it } from 'vitest';
import { columnasDeLaFila } from './columnasDeLaFila';

// En el celular, la fila de una lista es una grilla: la ficha, el texto y, si la hay, la flecha.
// Una columna vacía dejaría su espacio de más a la derecha (pedido 206). El monto va debajo del
// texto: en su propia columna dejaba el nombre en 100 px y tapaba sus etiquetas (pedido 218).
describe('las columnas de una fila en el celular', () => {
  it('lleva la ficha y el texto, y suma la flecha solo si la hay', () => {
    expect(columnasDeLaFila({ flecha: true })).toBe('auto minmax(0,1fr) auto');
    expect(columnasDeLaFila({ flecha: false })).toBe('auto minmax(0,1fr)');
  });
});
