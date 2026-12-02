import { describe, expect, it } from 'vitest';
import { lineasDelCartel } from './cartel';

// El cartel que aparece al pasar el mouse por el gráfico Día a día o Mes a mes.
describe('lineasDelCartel', () => {
  it('en Ventas dice el monto y cuántas ventas hubo', () => {
    expect(lineasDelCartel({ montoCentavos: 227430000, cantidad: 87 }, true)).toEqual([
      { texto: 'Monto: $2.274.300,00', destacada: true },
      { texto: 'Ventas: 87', destacada: false },
    ]);
  });

  it('sin ventas, dice cero ventas', () => {
    expect(lineasDelCartel({ montoCentavos: 0, cantidad: 0 }, true)).toEqual([
      { texto: 'Monto: $0,00', destacada: true },
      { texto: 'Ventas: 0', destacada: false },
    ]);
  });

  it('fuera de Ventas, como en Gastos, dice solo el monto', () => {
    expect(lineasDelCartel({ montoCentavos: 50000, cantidad: 2 }, false)).toEqual([
      { texto: 'Monto: $500,00', destacada: true },
    ]);
  });

  it('un día que todavía no llegó no tiene cartel', () => {
    expect(lineasDelCartel({ montoCentavos: null, cantidad: null }, true)).toEqual([]);
  });
});
