import { describe, expect, it } from 'vitest';
import { mediosDelReporte } from './medios';

describe('mediosDelReporte', () => {
  it('cada medio con su nombre y su parte del total; sin medio, al final', () => {
    const filas = mediosDelReporte([
      { medio: 'efectivo', ventas: 2, monto_centavos: 235000 },
      { medio: 'debito', ventas: 1, monto_centavos: 100000 },
      { medio: 'fuera_de_caja', ventas: 1, monto_centavos: 100000 },
      { medio: 'sin_medio', ventas: 1, monto_centavos: 100000 },
    ]);
    expect(filas).toEqual([
      { clave: 'efectivo', nombre: 'Efectivo', ventas: 2, montoCentavos: 235000, parte: 44 },
      { clave: 'debito', nombre: 'Tarjeta de débito', ventas: 1, montoCentavos: 100000, parte: 19 },
      {
        clave: 'fuera_de_caja',
        nombre: 'Fuera de la caja',
        ventas: 1,
        montoCentavos: 100000,
        parte: 19,
      },
      { clave: 'sin_medio', nombre: 'Sin medio', ventas: 1, montoCentavos: 100000, parte: 19 },
    ]);
    expect(filas.reduce((s, f) => s + f.montoCentavos, 0)).toBe(535000);
  });

  it('sin nada, sin filas', () => {
    expect(mediosDelReporte([])).toEqual([]);
  });
});
