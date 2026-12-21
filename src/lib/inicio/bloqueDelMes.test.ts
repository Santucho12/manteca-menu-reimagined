import { describe, expect, it } from 'vitest';
import { porcionDelResultado, textoDeLaPorcion, textoDeVentasDelMes } from './bloqueDelMes';

const r = (ventasCentavos: number, gastosCentavos: number, resultadoCentavos: number | null) => ({
  ventasCentavos,
  gastosCentavos,
  resultadoCentavos,
  categorias: [],
});

describe('porcionDelResultado', () => {
  it('es el resultado sobre las ventas, redondeado', () =>
    expect(porcionDelResultado(r(1000000, 450000, 550000))).toBe(55));
  it('sin resultado calculado no hay porcion', () =>
    expect(porcionDelResultado(r(1000000, 0, null))).toBeNull());
  it('sin ventas no hay porcion', () => expect(porcionDelResultado(r(0, 100, -100))).toBeNull());
  it('con perdida queda en cero', () => expect(porcionDelResultado(r(1000, 3000, -2000))).toBe(0));
});

describe('textoDeLaPorcion', () => {
  it('dice cuanto queda de lo vendido', () =>
    expect(textoDeLaPorcion(r(1000000, 450000, 550000))).toBe(
      'Después de pagar los gastos, te queda el 55% de lo que vendiste',
    ));
  it('sin resultado dice sin calcular', () =>
    expect(textoDeLaPorcion(r(1000000, 0, null))).toBe('Sin calcular'));
  // Pedido 243: con pérdida decía «te queda el 0%», que no cuenta cuánto se perdió.
  it('si se gasto mas de lo vendido, lo dice con el monto', () => {
    const texto = 'Hasta hoy gastaste $20,00 más de lo que vendiste';
    expect(textoDeLaPorcion(r(1000, 3000, -2000))).toBe(texto);
    expect(textoDeLaPorcion(r(0, 2000, -2000))).toBe(texto);
  });
});

describe('textoDeVentasDelMes', () => {
  it('una venta va en singular', () =>
    expect(textoDeVentasDelMes(1)).toBe('Del 1 a hoy · 1 venta'));
  it('varias van en plural', () =>
    expect(textoDeVentasDelMes(569)).toBe('Del 1 a hoy · 569 ventas'));
});
