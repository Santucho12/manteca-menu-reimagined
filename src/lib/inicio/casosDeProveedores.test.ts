import { describe, expect, it } from 'vitest';
import { DIAS_DE_PEDIDO } from './casosDeMateriaPrima';
import {
  casosDeProveedores,
  type DatosDeProveedores,
  type GastoDeProveedor,
} from './casosDeProveedores';

const HOY = '2026-11-26';
const molino = { proveedorId: 'm', proveedor: 'Molino' };

const gasto = (id: string, cambios: Partial<GastoDeProveedor> = {}): GastoDeProveedor => ({
  id,
  ...molino,
  montoCentavos: 100_000,
  fecha: HOY,
  fijo: false,
  mercaderia: false,
  conDetalle: false,
  cargado: `2026-11-26T12:00:0${id.charCodeAt(0) % 10}Z`,
  ...cambios,
});

const datos = (cambios: Partial<DatosDeProveedores>): DatosDeProveedores => ({
  gastos: [],
  conQueComprar: [],
  vencidas: [],
  recibidos: [],
  teDeben: [],
  ...cambios,
});
const casos = (cambios: Partial<DatosDeProveedores>) => casosDeProveedores(datos(cambios), HOY);

it('el pedido sin recibir avisa desde una semana', () => {
  expect(DIAS_DE_PEDIDO).toBe(7);
});

describe('¿cargado dos veces?', () => {
  const dobles = (...gastos: GastoDeProveedor[]) => casos({ gastos }).dobles;

  it('mismo proveedor y monto, el mismo dia o con uno de diferencia', () => {
    expect(dobles(gasto('a', { fecha: '2026-11-25' }), gasto('b'))).toEqual([
      { ...molino, id: 'b', montoCentavos: 100_000, diasEntre: 1, fecha: HOY },
    ]);
    expect(dobles(gasto('a'), gasto('b'))).toMatchObject([{ diasEntre: 0 }]);
  });

  it('no si cambia el monto, el proveedor, pasan dos dias o es un fijo', () => {
    expect(dobles(gasto('a'), gasto('b', { montoCentavos: 100_001 }))).toEqual([]);
    expect(dobles(gasto('a'), gasto('b', { proveedorId: 'x' }))).toEqual([]);
    expect(dobles(gasto('a', { fecha: '2026-11-24' }), gasto('b'))).toEqual([]);
    expect(dobles(gasto('a', { fijo: true }), gasto('b'))).toEqual([]);
  });

  // Pedido 243: «Pagar deuda» anota en el mismo momento un pago por cada factura.
  it('no si los dos se cargaron juntos, en la misma operación', () => {
    const cargado = '2026-11-26T15:00:00Z';
    expect(dobles(gasto('a', { cargado }), gasto('b', { cargado }))).toEqual([]);
  });

  it('solo si el mas nuevo es de los ultimos 7 dias, y una vez por gasto', () => {
    const viejos = [gasto('a', { fecha: '2026-11-19' }), gasto('b', { fecha: '2026-11-19' })];
    expect(dobles(...viejos)).toEqual([]);
    expect(dobles(gasto('a'), gasto('b'), gasto('c'))).toHaveLength(2);
  });
});

describe('deuda vencida por proveedor', () => {
  const deuda = (montoCentavos: number, vencimiento: string, proveedorId = 'm') => ({
    ...molino,
    proveedorId,
    montoCentavos,
    vencimiento,
  });

  it('una por proveedor, con el total y desde cuando, la mas vieja primero', () => {
    const vencidas = [
      deuda(5_000, '2026-11-20'),
      deuda(3_000, '2026-11-24'),
      deuda(9_000, '2026-11-10', 'x'),
    ];
    expect(casos({ vencidas }).deudas).toMatchObject([
      { proveedorId: 'x', montoCentavos: 9_000, dias: 16 },
      { proveedorId: 'm', montoCentavos: 8_000, dias: 6 },
    ]);
  });
});

describe('llego de menos', () => {
  const renglon = (pedida: number | null, llego: number) => ({
    insumo: 'Azúcar',
    comoSeCompra: 'Bolsa de 25 kg',
    pedida,
    llego,
  });
  const recibido = (fecha: string, ...renglones: ReturnType<typeof renglon>[]) => ({
    ...molino,
    compraId: 'c1',
    llego: fecha,
    conNota: false,
    renglones,
  });

  it('lo que falto de cada articulo pedido', () => {
    const recibidos = [recibido(HOY, renglon(5, 3), renglon(2, 2), renglon(null, 1))];
    expect(casos({ recibidos }).faltantes).toEqual([
      { ...molino, compraId: 'c1', faltaron: ['2 × Azúcar (Bolsa de 25 kg)'] },
    ]);
  });

  it('no si el proveedor ya dio la nota de crédito (pedido 243)', () => {
    const conNota = { ...recibido(HOY, renglon(5, 3)), conNota: true };
    expect(casos({ recibidos: [conNota] }).faltantes).toEqual([]);
  });

  it('solo de los ultimos 7 dias, y lo que no vino entero', () => {
    expect(casos({ recibidos: [recibido('2026-11-19', renglon(5, 3))] }).faltantes).toEqual([]);
    expect(casos({ recibidos: [recibido(HOY, renglon(5, 6))] }).faltantes).toEqual([]);
  });
});

describe('pago fuera de lo normal', () => {
  const previos = ['2026-09-01', '2026-10-01', '2026-10-15', '2026-11-01'].map((fecha, i) =>
    gasto(`p${i}`, { fecha, montoCentavos: 100_000 + i }),
  );
  const raros = (cambios: Partial<GastoDeProveedor>, antes = previos) =>
    casos({ gastos: [...antes, gasto('r', cambios)] }).raros;

  it('desde 4 veces lo habitual de los 90 dias anteriores', () => {
    expect(raros({ montoCentavos: 400_008 })).toEqual([
      { ...molino, id: 'r', montoCentavos: 400_008, habitual: 100_002, fecha: HOY },
    ]);
    expect(raros({ montoCentavos: 400_000 })).toEqual([]);
  });

  it('no con menos de 4 pagos, un fijo o un pago de hace mas de 7 dias', () => {
    expect(raros({ montoCentavos: 900_000 }, previos.slice(1))).toEqual([]);
    expect(raros({ montoCentavos: 900_000, fijo: true })).toEqual([]);
    expect(raros({ montoCentavos: 900_000, fecha: '2026-11-19' })).toEqual([]);
  });
});

describe('compras sin detalle', () => {
  const merca = (id: string, cambios: Partial<GastoDeProveedor> = {}) =>
    gasto(id, { mercaderia: true, montoCentavos: 1_000 + id.length, ...cambios });
  const sinDetalle = (gastos: GastoDeProveedor[], conQueComprar = ['m']) =>
    casos({ gastos, conQueComprar }).sinDetalle;

  it('por proveedor, cuantos pagos de mercaderia de los ultimos 30 dias', () => {
    const gastos = [merca('a'), merca('bb', { fecha: '2026-10-28' })];
    // El mas viejo primero.
    expect(sinDetalle(gastos)).toEqual([{ ...molino, cuantos: 2, ids: ['bb', 'a'] }]);
  });

  it('no cuenta lo que tiene detalle, otra categoria, lo viejo ni a quien no se le sumo nada', () => {
    const gastos = [
      merca('a', { conDetalle: true }),
      merca('bb', { mercaderia: false }),
      merca('ccc', { fecha: '2026-10-27' }),
    ];
    expect(sinDetalle(gastos)).toEqual([]);
    expect(sinDetalle([merca('a')], [])).toEqual([]);
  });
});

// Pedidos 197 y 241: el saldo a favor se avisa mientras no se use.
describe('lo que te deben', () => {
  it('pasa tal cual', () => {
    const aFavor = { proveedorId: 'm', proveedor: 'Molino', centavos: 3_600_000 };
    expect(casos({ teDeben: [aFavor] }).teDeben).toEqual([aFavor]);
  });
});
