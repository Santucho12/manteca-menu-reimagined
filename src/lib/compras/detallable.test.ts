import { describe, expect, it } from 'vitest';
import { sePuedeDetallar, type GastoParaDetallar } from './detallable';

// La mercaderia en Gastos (pedido 118): todo gasto de Mercaderia suma lo que vino.
const gasto = (cambios: Partial<GastoParaDetallar> = {}): GastoParaDetallar => ({
  anulado: false,
  compraId: null,
  esMercaderia: true,
  sinClasificar: false,
  pagoConDetalle: false,
  ...cambios,
});

describe('sePuedeDetallar', () => {
  it('cualquier gasto de Mercaderia sin detalle y sin anular, y uno viejo sin clasificar', () => {
    expect(sePuedeDetallar(gasto())).toBe(true);
    expect(sePuedeDetallar(gasto({ esMercaderia: false, sinClasificar: true }))).toBe(true);
  });

  it('no uno anulado, uno que ya tiene detalle, uno de otra categoria ni el pago que ya lo traia', () => {
    expect(sePuedeDetallar(gasto({ anulado: true }))).toBe(false);
    expect(sePuedeDetallar(gasto({ compraId: 'c' }))).toBe(false);
    expect(sePuedeDetallar(gasto({ esMercaderia: false }))).toBe(false);
    expect(sePuedeDetallar(gasto({ pagoConDetalle: true }))).toBe(false);
  });
});
