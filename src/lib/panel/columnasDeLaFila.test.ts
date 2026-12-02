import { describe, expect, it } from 'vitest';
import { columnasDeLaFila } from './columnasDeLaFila';

// En el celular, la fila de una lista es una grilla: la ficha, el texto y, si los hay, el monto y
// la flecha. Una columna vacía dejaría su espacio de más a la derecha (pedido 206).
describe('las columnas de una fila en el celular', () => {
  it('lleva la ficha y el texto, y suma el monto y la flecha solo si los hay', () => {
    expect(columnasDeLaFila({ derecha: true, flecha: true })).toBe('auto minmax(0,1fr) auto auto');
    expect(columnasDeLaFila({ derecha: true, flecha: false })).toBe('auto minmax(0,1fr) auto');
    expect(columnasDeLaFila({ derecha: false, flecha: true })).toBe('auto minmax(0,1fr) auto');
    expect(columnasDeLaFila({ derecha: false, flecha: false })).toBe('auto minmax(0,1fr)');
  });
});
