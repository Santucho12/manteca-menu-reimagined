import { describe, expect, it } from 'vitest';
import type { FilaDeCompra } from './consultas';
import { cifrasDeCompras } from './tablero';

const compra = (extra: Partial<FilaDeCompra>): FilaDeCompra => ({
  id: 'c',
  estado: 'recibida',
  anulado: false,
  fecha: '2026-11-20',
  total_centavos: 100000,
  proveedor: 'La Serenísima',
  renglones: 1,
  pagada: true,
  vencimiento: null,
  ...extra,
});

// Compras desde cero con la estética de Gastos (Santiago, 2026-11-22).
describe('cifrasDeCompras', () => {
  it('suma lo recibido, lo que queda por pagar y cuenta los pedidos sin recibir; lo anulado no cuenta', () => {
    const filas = [
      compra({ total_centavos: 100000 }),
      compra({ total_centavos: 50000, pagada: false, vencimiento: '2026-12-01' }),
      compra({ estado: 'pedida', fecha: null, total_centavos: 0, pagada: false }),
      compra({ anulado: true, total_centavos: 999999, pagada: false, vencimiento: '2026-12-01' }),
    ];
    expect(cifrasDeCompras(filas)).toEqual({
      recibidoCentavos: 150000,
      recibidas: 2,
      porPagarCentavos: 50000,
      porPagar: 1,
      pedidas: 1,
    });
  });
});
