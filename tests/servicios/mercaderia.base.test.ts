import { afterAll, describe, expect, it } from 'vitest';
import { gastoParaCompra } from '../../src/lib/compras/consultas';
import { compraParaIr, detalleDelGasto, pedidosDelProveedor } from '../../src/lib/compras/detalle';
import { anularCompra, compraDesdeGasto, pedirCompra } from '../../src/lib/compras/escritura';
import { listarGastos } from '../../src/lib/gastos/consultas';
import { diaEnArgentina } from '../../src/lib/fechas';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import { sembrarGasto } from '../gastos-de-prueba';
import { clienteComo } from '../sesiones';

// La mercaderia en Gastos (Santiago, 2026-11-25, pedido 118): lo que lee y escribe la pantalla.

const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar());

const HOY = diaEnArgentina(new Date());
const admin = () => clienteComo('admin');

async function gastoConDetalle(montoCentavos = 5_000) {
  const proveedor = await siembra.proveedor();
  const forma = await siembra.forma(proveedor.id);
  const gasto = await siembra.gastoDeMercaderia(proveedor.id, montoCentavos, HOY);
  const renglones = [{ formaId: forma.id, cantidad: '1', precio: '40' }];
  const datos = { gastoId: gasto, proveedorId: proveedor.id, renglones, factura: 'B-7' };
  const resultado = await compraDesdeGasto(await admin(), datos, unaClave());
  if (!resultado.ok) throw new Error(resultado.mensaje);
  return { proveedor, forma, gasto, compra: resultado.datos.id };
}

describe('gastoParaCompra', () => {
  it('trae cualquier gasto de Mercaderia sin detalle, y no uno de otra categoria', async () => {
    const proveedor = await siembra.proveedor();
    const gasto = await siembra.gastoDeMercaderia(proveedor.id, 3_000, HOY);
    expect(await gastoParaCompra(await admin(), gasto)).toMatchObject({
      id: gasto,
      montoCentavos: 3_000,
    });
    const alquiler = await sembrarGasto({ categoria: 'Alquiler' });
    siembra.gastos.push(alquiler.id);
    expect(await gastoParaCompra(await admin(), alquiler.id)).toBeNull();
  });

  it('no trae uno que ya tiene su detalle', async () => {
    const { gasto } = await gastoConDetalle();
    expect(await gastoParaCompra(await admin(), gasto)).toBeNull();
  });
});

describe('detalleDelGasto', () => {
  it('trae lo que vino, los otros cargos y el total', async () => {
    const { gasto, compra, forma } = await gastoConDetalle();
    expect(await detalleDelGasto(await admin(), gasto)).toMatchObject({
      compraId: compra,
      factura: 'B-7',
      otrosCargosCentavos: 1_000,
      totalCentavos: 5_000,
      renglones: [
        expect.objectContaining({ formaId: forma.id, cantidad: 1, subtotalCentavos: 4_000 }),
      ],
    });
  });

  it('sin detalle, nada; y caja no lo lee', async () => {
    const proveedor = await siembra.proveedor();
    const gasto = await siembra.gastoDeMercaderia(proveedor.id, 3_000, HOY);
    expect(await detalleDelGasto(await admin(), gasto)).toBeNull();
    const { gasto: detallado } = await gastoConDetalle();
    expect(await detalleDelGasto(await clienteComo('caja'), detallado)).toBeNull();
  });
});

describe('anularCompra', () => {
  it('sacar solo el detalle deja el gasto', async () => {
    const { gasto, compra } = await gastoConDetalle();
    const resultado = await anularCompra(await admin(), compra, 'No era esto', true);
    expect(resultado.ok).toBe(true);
    expect(await detalleDelGasto(await admin(), gasto)).toBeNull();
    expect(await gastoParaCompra(await admin(), gasto)).toMatchObject({ id: gasto });
  });

  it('el gasto de la caja se anula desde la caja: lo explica', async () => {
    const proveedor = await siembra.proveedor();
    const forma = await siembra.forma(proveedor.id);
    const { id: gasto } = await siembra.gastoDeCaja(2_000, HOY);
    const renglones = [{ formaId: forma.id, cantidad: '1', precio: '20' }];
    const datos = { gastoId: gasto, proveedorId: proveedor.id, renglones, factura: '' };
    const detalle = await compraDesdeGasto(await admin(), datos, unaClave());
    if (!detalle.ok) throw new Error(detalle.mensaje);
    expect(await anularCompra(await admin(), detalle.datos.id, 'Todo', false)).toEqual({
      ok: false,
      mensaje: 'Un gasto de la caja se anula desde Caja. Acá podés sacarle lo que vino.',
    });
  });
});

describe('compraParaIr', () => {
  it('dice adonde se ve cada compra: su gasto, o el proveedor si es un pedido', async () => {
    const { gasto, compra, proveedor, forma } = await gastoConDetalle();
    expect(await compraParaIr(await admin(), compra)).toMatchObject({ gastoId: gasto });
    const pedido = { proveedorId: proveedor.id, renglones: [{ formaId: forma.id, cantidad: '1' }] };
    const pedida = await pedirCompra(await admin(), pedido, unaClave());
    if (!pedida.ok) throw new Error(pedida.mensaje);
    expect(await compraParaIr(await admin(), pedida.datos.id)).toEqual({
      gastoId: null,
      pagoId: null,
      porPagarId: null,
      proveedorId: proveedor.id,
    });
    expect(await compraParaIr(await admin(), 'no-es-un-id')).toBeNull();
  });
});

describe('pedidosDelProveedor', () => {
  it('trae los pedidos sin recibir, con lo que se pidio', async () => {
    const proveedor = await siembra.proveedor();
    const forma = await siembra.forma(proveedor.id);
    const pedido = { proveedorId: proveedor.id, renglones: [{ formaId: forma.id, cantidad: '2' }] };
    const resultado = await pedirCompra(await admin(), pedido, unaClave());
    if (!resultado.ok) throw new Error(resultado.mensaje);
    expect(await pedidosDelProveedor(await admin(), proveedor.id)).toEqual([
      expect.objectContaining({
        id: resultado.datos.id,
        renglones: [expect.objectContaining({ formaId: forma.id, cantidadPedida: 2 })],
      }),
    ]);
    await anularCompra(await admin(), resultado.datos.id, 'Ya no', false);
    expect(await pedidosDelProveedor(await admin(), proveedor.id)).toEqual([]);
  });
});

describe('listarGastos', () => {
  it('«Solo la mercaderia» trae solo la Mercaderia, y marca la que tiene detalle', async () => {
    const { gasto } = await gastoConDetalle(7_777);
    const lista = await listarGastos(await admin(), {
      desde: HOY,
      hasta: HOY,
      tipo: 'mercaderia',
      pagina: 1,
    });
    expect(lista.filas.every((fila) => fila.categoria === 'Mercadería')).toBe(true);
    expect(lista.filas.find((fila) => fila.id === gasto)).toMatchObject({ conDetalle: true });
  });
});
