import { describe, expect, it } from 'vitest';
import {
  casosDeMateriaPrima,
  type CompraDeInsumo,
  type DatosDeMateriaPrima,
  type UnionDeInsumo,
} from './casosDeMateriaPrima';

const HOY = '2026-11-26';
const harina = { id: 'harina', nombre: 'Harina 000', activo: true };

const datos = (cambios: Partial<DatosDeMateriaPrima>): DatosDeMateriaPrima => ({
  insumos: [harina],
  usos: [{ insumoId: 'harina', recetaId: 'r1' }],
  sinCosto: [],
  compras: [],
  uniones: [],
  pedidos: [],
  ...cambios,
});
const casos = (cambios: Partial<DatosDeMateriaPrima>) => casosDeMateriaPrima(datos(cambios), HOY);

const compra = (cambios: Partial<CompraDeInsumo>): CompraDeInsumo => ({
  insumoId: 'harina',
  formaId: 'bolsa25',
  proveedorId: 'a',
  compraId: 'c1',
  fecha: HOY,
  orden: '1',
  precioCentavos: 3_000_000,
  contenido: 25_000,
  ...cambios,
});
const anterior = compra({ compraId: 'c0', fecha: '2026-10-01', orden: '0' });

const union = (cambios: Partial<UnionDeInsumo>): UnionDeInsumo => ({
  insumoId: 'harina',
  formaId: 'bolsa25',
  proveedorId: 'a',
  proveedor: 'Molino A',
  contenido: 25_000,
  referenciaCentavos: 3_000_000,
  cambiada: HOY,
  ...cambios,
});
const deB = (cambios: Partial<UnionDeInsumo>) =>
  union({ proveedorId: 'b', proveedor: 'Molino B', ...cambios });

describe('insumos sin precio', () => {
  it('los activos que estan en una receta y no tienen costo', () => {
    expect(casos({ sinCosto: ['harina'] }).sinPrecio).toEqual([harina]);
  });

  it('no cuenta lo que no se usa, ni lo desactivado', () => {
    expect(casos({ sinCosto: ['harina'], usos: [] }).sinPrecio).toEqual([]);
    const apagada = { ...harina, activo: false };
    expect(casos({ sinCosto: ['harina'], insumos: [apagada] }).sinPrecio).toEqual([]);
  });
});

describe('desactivados que siguen en recetas', () => {
  it('con cuantas recetas distintas', () => {
    const apagada = { ...harina, activo: false };
    const usos = ['r1', 'r1', 'r2'].map((recetaId) => ({ insumoId: 'harina', recetaId }));
    expect(casos({ insumos: [apagada], usos }).desactivados).toEqual([
      { id: 'harina', nombre: 'Harina 000', recetas: 2 },
    ]);
  });

  it('uno activo, o sin recetas, no', () => {
    expect(casos({}).desactivados).toEqual([]);
    expect(casos({ insumos: [{ ...harina, activo: false }], usos: [] }).desactivados).toEqual([]);
  });
});

describe('suba fuerte en la ultima compra', () => {
  const suba = (cambios: Partial<CompraDeInsumo>) =>
    casos({ compras: [anterior, compra(cambios)] }).subas;

  it('desde 20 % por unidad de uso, con su porcentaje', () => {
    expect(suba({ precioCentavos: 3_600_000 })).toEqual([
      { id: 'harina', nombre: 'Harina 000', porcentaje: 20 },
    ]);
    expect(suba({ precioCentavos: 3_599_999 })).toEqual([]);
  });

  it('compara por unidad: la bolsa mas grande no es una suba', () => {
    expect(suba({ precioCentavos: 6_000_000, contenido: 50_000 })).toEqual([]);
  });

  it('solo si la ultima es de hoy o de los 6 dias anteriores', () => {
    expect(suba({ precioCentavos: 4_000_000, fecha: '2026-11-20' })).toHaveLength(1);
    expect(suba({ precioCentavos: 4_000_000, fecha: '2026-11-19' })).toEqual([]);
  });

  it('dos renglones de la misma compra no son una compra anterior', () => {
    const compras = [compra({ orden: '1' }), compra({ orden: '2', precioCentavos: 4_000_000 })];
    expect(casos({ compras }).subas).toEqual([]);
  });

  it('un insumo desactivado no avisa', () => {
    const compras = [anterior, compra({ precioCentavos: 4_000_000 })];
    expect(casos({ compras, insumos: [{ ...harina, activo: false }] }).subas).toEqual([]);
  });
});

describe('mas caro con un proveedor', () => {
  const caro = { id: 'harina', nombre: 'Harina 000', caro: 'Molino B', barato: 'Molino A' };

  it('desde 25 % por unidad de uso entre dos proveedores', () => {
    const uniones = [union({}), deB({ referenciaCentavos: 3_750_000 })];
    expect(casos({ uniones }).diferencias).toEqual([{ ...caro, porcentaje: 25 }]);
    const casi = [union({}), deB({ referenciaCentavos: 3_749_999 })];
    expect(casos({ uniones: casi }).diferencias).toEqual([]);
  });

  it('manda lo ultimo que se le pago sobre su referencia', () => {
    const uniones = [union({}), deB({ referenciaCentavos: 3_000_000 })];
    const compras = [compra({ proveedorId: 'b', precioCentavos: 3_900_000 })];
    expect(casos({ uniones, compras }).diferencias).toEqual([{ ...caro, porcentaje: 30 }]);
  });

  // Santiago, 2026-11-26: la bolsa de 25 kg siempre sale menos por kilo que el paquete de 1 kg,
  // y el aviso quedaba para siempre sin decir nada.
  it('no compara envases de distinto tamaño', () => {
    const paquete = deB({ formaId: 'paquete', contenido: 1_000, referenciaCentavos: 200_000 });
    expect(casos({ uniones: [union({}), paquete] }).diferencias).toEqual([]);
  });

  it('del mismo tamaño, de cada proveedor toma su mejor precio', () => {
    const cara = deB({ formaId: 'otraMarca', referenciaCentavos: 9_000_000 });
    const uniones = [union({}), cara, deB({ referenciaCentavos: 3_100_000 })];
    expect(casos({ uniones }).diferencias).toEqual([]);
  });

  it('con varios tamaños, avisa el de mayor diferencia', () => {
    const grandes = { formaId: 'bolsa50', contenido: 50_000 };
    const uniones = [
      union({}),
      deB({ referenciaCentavos: 3_900_000 }),
      union({ ...grandes, referenciaCentavos: 5_000_000 }),
      deB({ ...grandes, referenciaCentavos: 7_500_000 }),
    ];
    expect(casos({ uniones }).diferencias).toEqual([{ ...caro, porcentaje: 50 }]);
  });

  it('descarta los precios de mas de 60 dias', () => {
    const vieja = deB({ referenciaCentavos: 9_000_000, cambiada: '2026-09-26' });
    expect(casos({ uniones: [union({}), vieja] }).diferencias).toEqual([]);
    const justa = deB({ referenciaCentavos: 9_000_000, cambiada: '2026-09-27' });
    expect(casos({ uniones: [union({}), justa] }).diferencias).toHaveLength(1);
  });

  it('con un solo proveedor, o sin precio, no hay con que comparar', () => {
    const otraForma = union({ formaId: 'x', referenciaCentavos: 9_000_000 });
    expect(casos({ uniones: [union({}), otraForma] }).diferencias).toEqual([]);
    const sinPrecio = deB({ referenciaCentavos: null });
    expect(casos({ uniones: [union({}), sinPrecio] }).diferencias).toEqual([]);
  });
});

describe('pedidos sin recibir', () => {
  const pedido = (dia: string) => ({ proveedorId: 'a', proveedor: 'Molino A', dia });

  it('desde 7 dias, con cuantos lleva, el mas viejo primero', () => {
    const pedidos = [pedido('2026-11-19'), pedido('2026-11-20'), pedido('2026-11-18')];
    expect(casos({ pedidos }).atrasados.map((p) => p.dias)).toEqual([8, 7]);
  });
});
