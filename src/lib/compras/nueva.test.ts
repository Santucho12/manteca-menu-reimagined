import { describe, expect, it } from 'vitest';
import type { FormaParaComprar } from './formas';
import {
  adondeIrAlCargar,
  compraNueva,
  compraRepetida,
  creditoParaUsar,
  enlaceDeCompras,
  filtrosDeCompras,
  saldoAFavorDe,
  textoDelSaldoAFavor,
  totalDeLasCompras,
} from './nueva';

// Compras vuelve a ser una sección (Santiago, 2026-11-30, pedido 199).
const HOY = '2026-11-30';
const CLAVE = '2d0b5e4a-7f3c-4e9a-9b4d-3c4d5e6f7081';
const PROVEEDOR = '0b8f3c2e-5d1a-4c7e-9f2b-1a2b3c4d5e6f';
const forma = (id: string, proveedorId: string): FormaParaComprar =>
  ({
    id,
    proveedorId,
    ultimoPrecioCentavos: 1_500_000,
    referenciaCentavos: null,
  }) as FormaParaComprar;
const FORMAS = [forma('f1', PROVEEDOR), forma('f2', 'otro')];

describe('compraNueva', () => {
  it('de hoy, sin proveedor ni artículos, y sin elegir el pago: se elige al cargar', () => {
    expect(compraNueva(HOY, FORMAS, CLAVE)).toMatchObject({
      compraId: '',
      proveedorId: '',
      fecha: HOY,
      renglones: [],
      pago: '',
      clave: CLAVE,
    });
  });

  it('desde el proveedor arranca con él; desde Materia prima, también con el artículo', () => {
    const desdeElProveedor = compraNueva(HOY, FORMAS, CLAVE, { proveedorId: PROVEEDOR });
    expect(desdeElProveedor).toMatchObject({ proveedorId: PROVEEDOR, renglones: [] });
    const desdeElInsumo = compraNueva(HOY, FORMAS, CLAVE, {
      proveedorId: PROVEEDOR,
      formaId: 'f1',
    });
    expect(desdeElInsumo.renglones).toEqual([{ formaId: 'f1', cantidad: '', precio: '15.000' }]);
  });

  it('un artículo que no vende ese proveedor no se suma', () => {
    const ajeno = compraNueva(HOY, FORMAS, CLAVE, { proveedorId: PROVEEDOR, formaId: 'f2' });
    expect(ajeno.renglones).toEqual([]);
  });
});

describe('totalDeLasCompras', () => {
  it('suma los artículos y los otros cargos de cada proveedor', () => {
    const compras = [
      { renglones: [{ cantidad: '2', precio: '1.000' }], otrosCargos: '500' },
      { renglones: [{ cantidad: '1,5', precio: '200' }], otrosCargos: '' },
    ];
    expect(totalDeLasCompras(compras)).toBe(280_000);
  });
});

describe('adondeIrAlCargar', () => {
  it('con una compra, a su ficha; con varias, a la lista', () => {
    expect(adondeIrAlCargar(['c1'])).toBe('/admin/compras/c1');
    expect(adondeIrAlCargar(['c1', 'c2'])).toBe('/admin/compras');
  });
});

describe('los filtros de la lista', () => {
  it('el mes de hoy y todos los proveedores, si no se pide otra cosa', () => {
    expect(filtrosDeCompras({}, HOY)).toEqual({ mes: '2026-11', proveedorId: null });
    expect(filtrosDeCompras({ mes: '2026-10', proveedor: PROVEEDOR }, HOY)).toEqual({
      mes: '2026-10',
      proveedorId: PROVEEDOR,
    });
    expect(filtrosDeCompras({ proveedor: 'cualquiera' }, HOY).proveedorId).toBeNull();
  });

  it('el enlace lleva solo lo que cambia', () => {
    expect(enlaceDeCompras({ mes: '2026-11', proveedorId: null }, HOY)).toBe('/admin/compras');
    expect(enlaceDeCompras({ mes: '2026-10', proveedorId: PROVEEDOR }, HOY)).toBe(
      `/admin/compras?mes=2026-10&proveedor=${PROVEEDOR}`,
    );
  });
});

// Volver a pedir (Santiago, 2026-11-30, pedido 203).
describe('compraRepetida', () => {
  const renglon = (formaId: string, cantidad: number, cantidadPedida: number | null = null) => ({
    formaId,
    cantidad,
    cantidadPedida,
  });

  it('el mismo proveedor y lo que se le pidió, al precio de hoy', () => {
    const repetida = compraRepetida(HOY, FORMAS, CLAVE, {
      proveedorId: PROVEEDOR,
      renglones: [renglon('f1', 1, 3)],
    });
    expect(repetida).toMatchObject({ proveedorId: PROVEEDOR, fecha: HOY, pago: '', clave: CLAVE });
    expect(repetida.renglones).toEqual([{ formaId: 'f1', cantidad: '3', precio: '15.000' }]);
  });

  it('sin lo que ese proveedor ya no vende ni lo que no se pidió', () => {
    const repetida = compraRepetida(HOY, FORMAS, CLAVE, {
      proveedorId: PROVEEDOR,
      renglones: [renglon('f2', 2), renglon('f1', 0)],
    });
    expect(repetida.renglones).toEqual([]);
  });
});

// Avisar el saldo a favor al pedirle (pedidos 203 y 241): miraba las compras con «Me deben», que ya
// no se usan, y nunca avisaba.
describe('el saldo a favor del proveedor', () => {
  const SALDOS = [
    { proveedorId: PROVEEDOR, proveedor: 'Molino', centavos: 3_600_000 },
    { proveedorId: 'otro', proveedor: 'Granja', centavos: 100 },
  ];

  it('solo el de ese proveedor', () => {
    expect(saldoAFavorDe(SALDOS, PROVEEDOR)).toBe(3_600_000);
    expect(saldoAFavorDe(SALDOS, 'nadie')).toBe(0);
    expect(saldoAFavorDe(SALDOS, '')).toBe(0);
  });

  it('lo dice con el monto', () => {
    expect(textoDelSaldoAFavor(0)).toBeNull();
    expect(textoDelSaldoAFavor(3_600_000)).toBe(
      'Tenés $36.000,00 a favor con este proveedor por notas de crédito. Si ya la pagaste, abajo podés usarlo.',
    );
  });

  it('todo el saldo, sin pasar de lo que suma la compra', () => {
    const compra = { renglones: [{ cantidad: '2', precio: '1.000' }], otrosCargos: '' };
    expect(creditoParaUsar(compra, 3_600_000)).toBe('2.000');
    expect(creditoParaUsar(compra, 50_000)).toBe('500');
  });
});
