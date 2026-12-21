import { describe, expect, it } from 'vitest';
import { textosDeRenglones } from './renglonesEditados';

const renglon = (cantidad: number, subtotal_centavos: number) => ({
  cantidad,
  descripcion: 'Budín · Unidad',
  subtotal_centavos,
});

// Pedido 243: si cambiaba solo el precio, se leía «1 × Budín → 1 × Budín».
describe('textosDeRenglones', () => {
  it('si cambia la cantidad, alcanza con decir qué y cuánto', () => {
    expect(textosDeRenglones([renglon(1, 300000)], [renglon(2, 600000)])).toEqual({
      antes: '1 × Budín · Unidad',
      despues: '2 × Budín · Unidad',
    });
  });

  it('si cambia solo el precio, dice el de cada uno', () => {
    expect(textosDeRenglones([renglon(2, 600000)], [renglon(2, 500000)])).toEqual({
      antes: '2 × Budín · Unidad a $3.000,00',
      despues: '2 × Budín · Unidad a $2.500,00',
    });
  });

  it('una cantidad con decimales va con coma', () => {
    expect(textosDeRenglones([renglon(1.5, 300000)], []).antes).toBe('1,5 × Budín · Unidad');
  });
});
