import { describe, expect, it } from 'vitest';
import { proveedoresDelReporte } from './proveedores';

describe('proveedoresDelReporte', () => {
  it('cada proveedor con su parte de los gastos; sin proveedor, con su propia clave', () => {
    const filas = proveedoresDelReporte([
      { proveedor_id: 'p1', proveedor: 'Molino', gastos: 2, monto_centavos: 150000 },
      { proveedor_id: 'p2', proveedor: 'Lácteos', gastos: 1, monto_centavos: 70000 },
      { proveedor_id: null, proveedor: 'Sin proveedor', gastos: 2, monto_centavos: 230000 },
    ]);
    expect(filas).toEqual([
      { clave: 'p1', nombre: 'Molino', gastos: 2, montoCentavos: 150000, parte: 33 },
      { clave: 'p2', nombre: 'Lácteos', gastos: 1, montoCentavos: 70000, parte: 16 },
      {
        clave: 'sin-proveedor',
        nombre: 'Sin proveedor',
        gastos: 2,
        montoCentavos: 230000,
        parte: 51,
      },
    ]);
    expect(filas.reduce((s, f) => s + f.montoCentavos, 0)).toBe(450000);
  });
});
