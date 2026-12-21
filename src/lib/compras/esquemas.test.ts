import { describe, expect, it } from 'vitest';
import {
  compraParaLaBase,
  comprasParaLaBase,
  desdeGastoParaLaBase,
  edicionParaLaBase,
  esquemaAnularCompra,
  esquemaCompra,
  esquemaCompras,
  esquemaDesdeGasto,
  esquemaLoQueVino,
  esquemaPedido,
  pedidoParaLaBase,
} from './esquemas';

const PROVEEDOR = '0b8f3c2e-5d1a-4c7e-9f2b-1a2b3c4d5e6f';
const FORMA = '1c9a4d3f-6e2b-4d8f-8a3c-2b3c4d5e6f70';
const CLAVE = '2d0b5e4a-7f3c-4e9a-9b4d-3c4d5e6f7081';

const compra = {
  compraId: '',
  proveedorId: PROVEEDOR,
  fecha: '2026-11-19',
  renglones: [{ formaId: FORMA, cantidad: '2', precio: '30.000' }],
  otrosCargos: '',
  factura: ' A-123 ',
  pago: 'pagada' as const,
  medio: 'transferencia' as const,
  fechaDePago: '2026-11-19',
  vencimiento: '',
};

describe('esquemaCompra', () => {
  it('pasa a la base con centavos, la clave y el pago pagado', () => {
    expect(compraParaLaBase(esquemaCompra.parse(compra), CLAVE)).toEqual({
      compra_id: null,
      proveedor_id: PROVEEDOR,
      fecha: '2026-11-19',
      renglones: [{ forma_de_compra_id: FORMA, cantidad: 2, precio_unitario_centavos: 3_000_000 }],
      otros_cargos_centavos: 0,
      factura: 'A-123',
      pago: { tipo: 'pagada', medio: 'transferencia', fecha: '2026-11-19' },
      clave: CLAVE,
    });
  });

  it('por pagar pide el vencimiento y no el medio', () => {
    const datos = esquemaCompra.parse({ ...compra, pago: 'por_pagar', vencimiento: '2026-12-01' });
    expect(compraParaLaBase(datos, CLAVE).pago).toEqual({
      tipo: 'por_pagar',
      vencimiento: '2026-12-01',
    });
    const sinVencimiento = esquemaCompra.safeParse({ ...compra, pago: 'por_pagar' });
    expect(sinVencimiento.error!.issues.map((e) => e.path[0])).toContain('vencimiento');
  });

  // Santiago, 2026-12-21 (pedido 241): un precio olvidado entraba a $0 sin avisar.
  it('una bonificacion se escribe: $0; un precio vacio se avisa', () => {
    const con = (precio: string) => ({
      ...compra,
      renglones: [{ formaId: FORMA, cantidad: '1', precio }],
    });
    const datos = esquemaCompra.parse(con('0'));
    expect(compraParaLaBase(datos, CLAVE).renglones[0]!.precio_unitario_centavos).toBe(0);
    const vacio = esquemaCompra.safeParse(con(' '));
    expect(vacio.error!.issues[0]).toMatchObject({
      path: ['renglones', 0, 'precio'],
      message: 'Escribí el precio. Si te lo bonificaron, poné 0.',
    });
  });

  it('los otros cargos aceptan $0 o nada', () => {
    for (const otrosCargos of ['', '0', '0,00']) {
      const datos = esquemaCompra.parse({ ...compra, otrosCargos });
      expect(compraParaLaBase(datos, CLAVE).otros_cargos_centavos).toBe(0);
    }
  });

  it('pagada, Nueva compra manda el saldo a favor que se usa; por pagar, no', () => {
    const una = { ...compra, clave: CLAVE, credito: '10.000' };
    const [pagada] = comprasParaLaBase(esquemaCompras.parse({ compras: [una] })).compras;
    expect(pagada!.pago).toEqual({
      tipo: 'pagada',
      medio: 'transferencia',
      fecha: '2026-11-19',
      credito_centavos: 1_000_000,
    });
    const debe = { ...una, pago: 'por_pagar', vencimiento: '2026-12-01' };
    const [porPagar] = comprasParaLaBase(esquemaCompras.parse({ compras: [debe] })).compras;
    expect(porPagar!.pago).toEqual({ tipo: 'por_pagar', vencimiento: '2026-12-01' });
  });

  it('rechaza una cantidad en cero, otros cargos mal escritos y sin renglones', () => {
    const malos = esquemaCompra.safeParse({
      ...compra,
      otrosCargos: '1.5',
      renglones: [{ formaId: FORMA, cantidad: '0', precio: '1' }],
    });
    const campos = malos.error!.issues.map((e) => e.path.join('.'));
    expect(campos).toEqual(expect.arrayContaining(['otrosCargos', 'renglones.0.cantidad']));
    expect(esquemaCompra.safeParse({ ...compra, renglones: [] }).success).toBe(false);
  });
});

describe('esquemaPedido', () => {
  it('lleva el proveedor y las cantidades', () => {
    const datos = esquemaPedido.parse({
      proveedorId: PROVEEDOR,
      renglones: [{ formaId: FORMA, cantidad: '3' }],
    });
    expect(pedidoParaLaBase(datos, CLAVE)).toEqual({
      proveedor_id: PROVEEDOR,
      renglones: [{ forma_de_compra_id: FORMA, cantidad: 3 }],
      clave: CLAVE,
    });
  });
});

describe('esquemaAnularCompra', () => {
  it('pide el motivo', () => {
    expect(esquemaAnularCompra.safeParse({ id: CLAVE, motivo: ' ' }).success).toBe(false);
    expect(esquemaAnularCompra.safeParse({ id: CLAVE, motivo: 'Vino mal' }).success).toBe(true);
  });

  // Pedido 118: sacar lo que vino deja el gasto; si no se dice, se anula todo.
  it('anula todo salvo que se pida sacar solo el detalle', () => {
    expect(esquemaAnularCompra.parse({ id: CLAVE, motivo: 'Vino mal' }).soloElDetalle).toBe(false);
    const soloElDetalle = { id: CLAVE, motivo: 'Vino mal', soloElDetalle: true };
    expect(esquemaAnularCompra.parse(soloElDetalle).soloElDetalle).toBe(true);
  });
});

// Editar lo que vino (pedido 190): los otros cargos se escriben y la diferencia se nombra.
const COMPRA = '3e1c6f5b-8a4d-4fab-8c5e-4d5e6f708192';
const edicion = {
  compraId: COMPRA,
  renglones: [{ formaId: FORMA, cantidad: '2', precio: '30.000' }],
  otrosCargos: '1.500',
  factura: ' A-0001-00000123 ',
  diferencia: { como: 'por_pagar' as const, vencimiento: '2026-12-10' },
};
const conDiferencia = (como: '' | 'a_favor' | 'por_pagar', vencimiento = '2026-12-10') => ({
  ...edicion,
  diferencia: { como, vencimiento },
});

describe('esquemaLoQueVino', () => {
  // La factura llega con la mercadería: se anota al editar (Santiago, 2026-11-30, pedido 199).
  it('pasa a la base con la factura, los otros cargos, la diferencia y la clave', () => {
    expect(edicionParaLaBase(esquemaLoQueVino.parse(edicion), CLAVE)).toEqual({
      compra_id: COMPRA,
      renglones: [{ forma_de_compra_id: FORMA, cantidad: 2, precio_unitario_centavos: 3_000_000 }],
      otros_cargos_centavos: 150_000,
      factura: 'A-0001-00000123',
      diferencia: { como: 'por_pagar', vencimiento: '2026-12-10' },
      clave: CLAVE,
    });
  });

  it('sin elegir no manda nada, y la fecha va solo si queda por pagar', () => {
    const base = (datos: unknown) => edicionParaLaBase(esquemaLoQueVino.parse(datos), CLAVE);
    expect(base(conDiferencia('')).diferencia).toEqual({});
    expect(base(conDiferencia('a_favor')).diferencia).toEqual({ como: 'a_favor' });
  });

  it('lo que queda por pagar pide cuándo vence', () => {
    expect(esquemaLoQueVino.safeParse(conDiferencia('por_pagar', '')).success).toBe(false);
  });
});

describe('esquemaDesdeGasto', () => {
  it('manda los otros cargos que se escribieron y qué pasó con la diferencia', () => {
    const datos = esquemaDesdeGasto.parse({
      gastoId: COMPRA,
      proveedorId: PROVEEDOR,
      renglones: edicion.renglones,
      factura: '',
      otrosCargos: '500',
      diferencia: { como: 'a_favor', vencimiento: '' },
    });
    expect(desdeGastoParaLaBase(datos, CLAVE)).toMatchObject({
      otros_cargos_centavos: 50_000,
      diferencia: { como: 'a_favor' },
    });
  });
});

// Compras vuelve a ser una sección (Santiago, 2026-11-30, pedido 199): uno o más proveedores, cada
// uno con su clave y su pago.
describe('esquemaCompras', () => {
  const CLAVE_2 = '3e1c6f5b-8a4d-4f0b-8c5e-4d5e6f708192';
  const OTRO = '4f2d7a6c-9b5e-4a1c-9d6f-5e6f708192a3';
  const deUno = { ...compra, clave: CLAVE };
  const deOtro = {
    ...compra,
    proveedorId: OTRO,
    pago: 'por_pagar' as const,
    vencimiento: '2026-12-10',
    clave: CLAVE_2,
  };

  it('pasa a la base una compra por proveedor, cada una con su clave y su pago', () => {
    const base = comprasParaLaBase(esquemaCompras.parse({ compras: [deUno, deOtro] }));
    expect(base.compras).toHaveLength(2);
    expect(base.compras[0]).toMatchObject({
      proveedor_id: PROVEEDOR,
      clave: CLAVE,
      compra_id: null,
    });
    expect(base.compras[1]).toMatchObject({
      proveedor_id: OTRO,
      clave: CLAVE_2,
      pago: { tipo: 'por_pagar', vencimiento: '2026-12-10' },
    });
  });

  it('un proveedor no se repite en la misma carga', () => {
    const repetido = esquemaCompras.safeParse({ compras: [deUno, { ...deUno, clave: CLAVE_2 }] });
    expect(repetido.error!.issues).toContainEqual(
      expect.objectContaining({
        path: ['compras', 1, 'proveedorId'],
        message: 'Ese proveedor ya está en esta compra.',
      }),
    );
  });

  it('pide al menos un proveedor, y a cada uno la fecha de su pago', () => {
    expect(esquemaCompras.safeParse({ compras: [] }).success).toBe(false);
    const sinVencimiento = esquemaCompras.safeParse({ compras: [{ ...deOtro, vencimiento: '' }] });
    expect(sinVencimiento.error!.issues[0]!.path).toEqual(['compras', 0, 'vencimiento']);
  });
});

// Santiago, 2026-11-30 (pedido 204): cargar 10 y después 2 más del mismo artículo guardaba 2. La
// base guarda un renglón por artículo: se suman antes de mandarlos.
describe('el mismo artículo dos veces', () => {
  const dos = (precio: string) => [
    { formaId: FORMA, cantidad: '10', precio: '30.000' },
    { formaId: FORMA, cantidad: '2,5', precio },
  ];
  const UNO = { forma_de_compra_id: FORMA, cantidad: 12.5, precio_unitario_centavos: 3_000_000 };

  it('se suma en un renglón, al cargar la compra y al editarla', () => {
    const datos = esquemaCompras.parse({
      compras: [{ ...compra, renglones: dos('30.000'), clave: CLAVE }],
    });
    expect(comprasParaLaBase(datos).compras[0]!.renglones).toEqual([UNO]);
    const editada = esquemaLoQueVino.parse({ ...edicion, renglones: dos('30.000') });
    expect(edicionParaLaBase(editada, CLAVE).renglones).toEqual([UNO]);
  });

  it('a distinto precio pide dejar el mismo, en el segundo', () => {
    const datos = { compras: [{ ...compra, renglones: dos('31.000'), clave: CLAVE }] };
    expect(esquemaCompras.safeParse(datos).error!.issues).toContainEqual(
      expect.objectContaining({
        path: ['compras', 0, 'renglones', 1, 'precio'],
        message: 'Ya está arriba a otro precio: poné el mismo o dejalo en un solo renglón.',
      }),
    );
  });
});
