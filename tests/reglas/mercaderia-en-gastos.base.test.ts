import { afterAll, describe, expect, it } from 'vitest';
import { diaEnArgentina } from '../../src/lib/fechas';
import type { Json } from '../../src/lib/supabase/tipos';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import { idDeCategoria, pagarComoAdmin, sembrarGasto } from '../gastos-de-prueba';
import { clienteComo } from '../sesiones';

// La mercaderia en Gastos (Santiago, 2026-11-25, pedido 118): todo gasto de Mercaderia suma lo
// que vino, al cargarlo o despues; el detalle se saca sin perder el gasto, y se anula todo junto.

const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar());

const HOY = diaEnArgentina(new Date());
const admin = () => clienteComo('admin');

const leer = async (tabla: 'compras' | 'gastos' | 'gastos_por_pagar', id: string) =>
  (await clienteSecretoDePruebas().from(tabla).select('*').eq('id', id).single()).data as Record<
    string,
    unknown
  >;

async function preparar() {
  const proveedor = await siembra.proveedor();
  const forma = await siembra.forma(proveedor.id);
  return { proveedor, forma };
}

async function detallar(
  gastoId: string,
  proveedorId: string,
  formaId: string,
  precio: number,
  otros = 0,
) {
  const renglones = [
    { forma_de_compra_id: formaId, cantidad: 1, precio_unitario_centavos: precio },
  ];
  const datos = {
    gasto_id: gastoId,
    proveedor_id: proveedorId,
    clave: unaClave(),
    renglones,
    otros_cargos_centavos: otros,
  };
  return (await admin()).rpc('compras_desde_gasto', { datos });
}

async function anular(compraId: string, soloElDetalle: boolean) {
  return (await admin()).rpc('compras_anular', {
    la_compra: compraId,
    motivo: 'Probando',
    solo_el_detalle: soloElDetalle,
  });
}

/** Una compra cargada con su detalle, pagada o por pagar. */
async function compraConDetalle(proveedorId: string, formaId: string, pago: Json) {
  const datos = {
    proveedor_id: proveedorId,
    fecha: HOY,
    clave: unaClave(),
    pago,
    renglones: [{ forma_de_compra_id: formaId, cantidad: 1, precio_unitario_centavos: 9_000 }],
  };
  const { data, error } = await (await admin()).rpc('compras_recibir', { datos });
  if (error) throw new Error(`No pude cargar la compra: ${error.message}`);
  return data!;
}

async function costoDe(insumoId: string) {
  const { data } = await (await admin()).rpc('costo_de_insumos');
  return (data ?? []).find((fila) => fila.insumo_id === insumoId);
}

describe('todo gasto de Mercaderia suma lo que vino', () => {
  // Desde el pedido 190 los otros cargos se escriben: lo que falta ya no va solo ahí.
  it('uno cargado a mano: el monto queda, con los otros cargos que se escribieron', async () => {
    const { proveedor, forma } = await preparar();
    const gasto = await siembra.gastoDeMercaderia(proveedor.id, 5_000, HOY);
    const { data: compra, error } = await detallar(gasto, proveedor.id, forma.id, 4_000, 1_000);
    expect(error).toBeNull();
    expect(await leer('compras', compra!)).toMatchObject({
      gasto_id: gasto,
      total_centavos: 5_000,
      otros_cargos_centavos: 1_000,
    });
    expect(await leer('gastos', gasto)).toMatchObject({ compra_id: compra, monto_centavos: 5_000 });
    expect((await costoDe(forma.insumoId))?.origen).toBe('compra');
  });

  it('uno que la caja anoto en el turno, todavia sin cierre', async () => {
    const { proveedor, forma } = await preparar();
    const gasto = await siembra.gastoAnotado(3_000, HOY);
    expect((await detallar(gasto, proveedor.id, forma.id, 3_000)).error).toBeNull();
    expect(await leer('gastos', gasto)).toMatchObject({
      proveedor_id: proveedor.id,
      medio_de_pago: 'efectivo_caja',
      monto_centavos: 3_000,
    });
  });

  it('uno del cierre que la caja ya cargo como Mercaderia', async () => {
    const { proveedor, forma } = await preparar();
    const { id: gasto } = await siembra.gastoDeCaja(2_000, HOY, await idDeCategoria('Mercadería'));
    expect((await detallar(gasto, proveedor.id, forma.id, 2_000)).error).toBeNull();
  });

  it('el pago de algo que estaba por pagar', async () => {
    const { proveedor, forma } = await preparar();
    const { gastoId } = await siembra.pagoDePorPagar(proveedor.id, 7_000, HOY);
    const { data: compra, error } = await detallar(gastoId, proveedor.id, forma.id, 7_000);
    expect(error).toBeNull();
    expect((await leer('gastos', gastoId)).compra_id).toBe(compra);
  });
});

describe('lo que no se detalla: PU312', () => {
  it('un gasto anulado o de otra categoria', async () => {
    const { proveedor, forma } = await preparar();
    const anulado = await sembrarGasto({
      categoria: 'Mercadería',
      proveedorId: proveedor.id,
      anulado: true,
    });
    const alquiler = await sembrarGasto({ categoria: 'Alquiler' });
    siembra.gastos.push(anulado.id, alquiler.id);
    for (const gasto of [anulado.id, alquiler.id]) {
      expect((await detallar(gasto, proveedor.id, forma.id, 1_000)).error?.code).toBe('PU312');
    }
  });

  it('un gasto que ya tiene su detalle, ni el pago de algo por pagar que lo traia', async () => {
    const { proveedor, forma } = await preparar();
    const gasto = await siembra.gastoDeMercaderia(proveedor.id, 5_000, HOY);
    await detallar(gasto, proveedor.id, forma.id, 5_000);
    expect((await detallar(gasto, proveedor.id, forma.id, 5_000)).error?.code).toBe('PU312');
    const porPagar = { tipo: 'por_pagar', vencimiento: '2099-01-10' };
    const compra = await leer('compras', await compraConDetalle(proveedor.id, forma.id, porPagar));
    const pago = await pagarComoAdmin(compra.por_pagar_id as string, {
      fecha: HOY,
      montoCentavos: 9_000,
      categoriaId: await idDeCategoria('Mercadería'),
    });
    siembra.gastos.push(pago.data!.id);
    expect((await detallar(pago.data!.id, proveedor.id, forma.id, 9_000)).error?.code).toBe(
      'PU312',
    );
  });
});

describe('sacar lo que vino', () => {
  it('el gasto queda en Mercaderia y el insumo vuelve al precio anterior', async () => {
    const { proveedor, forma } = await preparar();
    const gasto = await siembra.gastoDeMercaderia(proveedor.id, 5_000, HOY);
    const { data: compra } = await detallar(gasto, proveedor.id, forma.id, 5_000);
    expect((await anular(compra!, true)).error).toBeNull();
    expect((await leer('compras', compra!)).anulado).toBe(true);
    expect(await leer('gastos', gasto)).toMatchObject({
      anulado: false,
      compra_id: null,
      categoria_id: await idDeCategoria('Mercadería'),
    });
    expect((await costoDe(forma.insumoId))?.origen).toBe('referencia');
  });

  it('el gasto de la caja queda en Mercaderia: ya no vuelve a Sin clasificar', async () => {
    const { proveedor, forma } = await preparar();
    const { id: gasto } = await siembra.gastoDeCaja(4_000, HOY);
    const { data: compra } = await detallar(gasto, proveedor.id, forma.id, 4_000);
    expect((await anular(compra!, true)).error).toBeNull();
    expect(await leer('gastos', gasto)).toMatchObject({
      anulado: false,
      compra_id: null,
      categoria_id: await idDeCategoria('Mercadería'),
    });
  });

  it('el gasto que genero una compra cargada con su detalle tambien queda', async () => {
    const { proveedor, forma } = await preparar();
    const pagada = { tipo: 'pagada', medio: 'transferencia', fecha: HOY };
    const compra = await compraConDetalle(proveedor.id, forma.id, pagada);
    const gasto = (await leer('compras', compra)).gasto_id as string;
    siembra.gastos.push(gasto);
    expect((await anular(compra, true)).error).toBeNull();
    expect(await leer('gastos', gasto)).toMatchObject({ anulado: false, compra_id: null });
  });
});

describe('anular todo', () => {
  it('el gasto de la caja se anula desde la caja: PC306', async () => {
    const { proveedor, forma } = await preparar();
    const mercaderia = await idDeCategoria('Mercadería');
    const { id: gasto } = await siembra.gastoDeCaja(2_500, HOY, mercaderia);
    const { data: compra } = await detallar(gasto, proveedor.id, forma.id, 2_500);
    expect((await anular(compra!, false)).error?.code).toBe('PC306');
    expect((await leer('compras', compra!)).anulado).toBe(false);
  });

  it('algo por pagar que ya se pago: anula el pago, lo por pagar y la compra', async () => {
    const { proveedor, forma } = await preparar();
    const porPagar = { tipo: 'por_pagar', vencimiento: '2099-01-10' };
    const compra = await compraConDetalle(proveedor.id, forma.id, porPagar);
    const pendiente = (await leer('compras', compra)).por_pagar_id as string;
    const pago = await pagarComoAdmin(pendiente, {
      fecha: HOY,
      montoCentavos: 9_000,
      categoriaId: await idDeCategoria('Mercadería'),
    });
    siembra.gastos.push(pago.data!.id);
    expect((await anular(compra, false)).error).toBeNull();
    expect((await leer('gastos', pago.data!.id)).anulado).toBe(true);
    expect((await leer('gastos_por_pagar', pendiente)).anulado).toBe(true);
    expect((await leer('compras', compra)).anulado).toBe(true);
  });

  it('el detalle que se le sumo al pago anula el pago y lo por pagar', async () => {
    const { proveedor, forma } = await preparar();
    const { gastoId, porPagarId } = await siembra.pagoDePorPagar(proveedor.id, 6_000, HOY);
    const { data: compra } = await detallar(gastoId, proveedor.id, forma.id, 6_000);
    expect((await anular(compra!, false)).error).toBeNull();
    expect((await leer('gastos', gastoId)).anulado).toBe(true);
    expect((await leer('gastos_por_pagar', porPagarId)).anulado).toBe(true);
  });
});

describe('la Mercaderia se reconoce por su marca', () => {
  it('no se desactiva: PG213', async () => {
    const mercaderia = await idDeCategoria('Mercadería');
    try {
      const { error } = await (
        await admin()
      )
        .from('categorias_de_gasto')
        .update({ activo: false })
        .eq('id', mercaderia);
      expect(error?.code).toBe('PG213');
    } finally {
      // Si la regla faltara, la prueba no deja la base sin Mercaderia.
      await clienteSecretoDePruebas()
        .from('categorias_de_gasto')
        .update({ activo: true })
        .eq('id', mercaderia);
    }
  });

  it('renombrada, una compra sigue generando su gasto de Mercaderia', async () => {
    const { proveedor, forma } = await preparar();
    const mercaderia = await idDeCategoria('Mercadería');
    const categorias = (await admin()).from('categorias_de_gasto');
    await categorias.update({ nombre: 'Mercadería renombrada' }).eq('id', mercaderia);
    try {
      const pagada = { tipo: 'pagada', medio: 'transferencia', fecha: HOY };
      const compra = await compraConDetalle(proveedor.id, forma.id, pagada);
      const gasto = (await leer('compras', compra)).gasto_id as string;
      expect((await leer('gastos', gasto)).categoria_id).toBe(mercaderia);
    } finally {
      await (
        await admin()
      )
        .from('categorias_de_gasto')
        .update({ nombre: 'Mercadería' })
        .eq('id', mercaderia);
    }
  });
});
