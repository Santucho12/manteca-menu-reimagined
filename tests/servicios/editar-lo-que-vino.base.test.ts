import { afterAll, describe, expect, it } from 'vitest';
import { gastoParaCompra } from '../../src/lib/compras/consultas';
import { detalleDelGasto } from '../../src/lib/compras/detalle';
import { compraParaEditar } from '../../src/lib/compras/edicion';
import { editarLoQueVino } from '../../src/lib/compras/escritura';
import { diaEnArgentina } from '../../src/lib/fechas';
import { sumarDias } from '../../src/lib/reportes/periodos';
import type { Json } from '../../src/lib/supabase/tipos';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import { idDeCategoria, pagarComoAdmin } from '../gastos-de-prueba';
import { clienteComo } from '../sesiones';

// Editar lo que vino (Santiago, 2026-11-30, pedido 190): lo que lee el formulario y lo que guarda.

const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar());

const HOY = diaEnArgentina(new Date());
const PAGADA = { tipo: 'pagada', medio: 'transferencia', fecha: HOY };
const admin = () => clienteComo('admin');

async function compra(pago: Json) {
  const proveedor = await siembra.proveedor();
  const forma = await siembra.forma(proveedor.id);
  const renglones = [
    { forma_de_compra_id: forma.id, cantidad: 2, precio_unitario_centavos: 9_000 },
  ];
  const datos = { proveedor_id: proveedor.id, fecha: HOY, clave: unaClave(), pago, renglones };
  const { data: id } = await (await admin()).rpc('compras_recibir', { datos });
  const { data: fila } = await clienteSecretoDePruebas()
    .from('compras')
    .select('gasto_id, por_pagar_id')
    .eq('id', id!)
    .single();
  return { id: id!, forma: forma.id, ...fila! };
}

const articulo = (formaId: string, cantidad: string) => ({ formaId, cantidad, precio: '90' });

describe('compraParaEditar', () => {
  it('por pagar: lo que vino, listo para el formulario', async () => {
    const c = await compra({ tipo: 'por_pagar', vencimiento: sumarDias(HOY, 5) });
    const leida = await compraParaEditar(await admin(), c.id);
    expect(leida).toMatchObject({ pagada: false, porPagarId: c.por_pagar_id, pagoId: null });
    expect(leida!.inicial).toEqual({
      compraId: c.id,
      renglones: [articulo(c.forma, '2')],
      otrosCargos: '',
      // Sin factura todavía: llega con la mercadería y se anota al editar (pedido 199).
      factura: '',
      diferencia: { como: '', vencimiento: '' },
    });
  });

  it('pagada: lo que se pagó y si salió de la caja', async () => {
    const c = await compra(PAGADA);
    expect(await compraParaEditar(await admin(), c.id)).toMatchObject({
      pagada: true,
      pagadoCentavos: 18_000,
      aparteCentavos: 0,
      deCaja: false,
      pagoId: c.gasto_id,
    });
  });

  it('un id que no es de una compra no trae nada, y caja no la lee', async () => {
    expect(await compraParaEditar(await admin(), 'no-es-un-id')).toBeNull();
    const c = await compra(PAGADA);
    expect(await compraParaEditar(await clienteComo('caja'), c.id)).toBeNull();
  });
});

describe('editarLoQueVino', () => {
  it('si falta decir qué pasó con la diferencia, lo pide; elegido, guarda', async () => {
    const c = await compra(PAGADA);
    const { inicial } = (await compraParaEditar(await admin(), c.id))!;
    const menos = { ...inicial, renglones: [articulo(c.forma, '1')] };
    expect(await editarLoQueVino(await admin(), menos, unaClave())).toEqual({
      ok: false,
      mensaje: 'Elegí qué pasó con la diferencia.',
    });
    const aFavor = { ...menos, diferencia: { como: 'a_favor' as const, vencimiento: '' } };
    expect((await editarLoQueVino(await admin(), aFavor, unaClave())).ok).toBe(true);
  });

  it('la ficha del gasto muestra lo que quedó por pagar aparte', async () => {
    const c = await compra(PAGADA);
    const { inicial } = (await compraParaEditar(await admin(), c.id))!;
    const vencimiento = sumarDias(HOY, 3);
    const mas = {
      ...inicial,
      renglones: [articulo(c.forma, '3')],
      diferencia: { como: 'por_pagar' as const, vencimiento },
    };
    expect((await editarLoQueVino(await admin(), mas, unaClave())).ok).toBe(true);
    expect(await detalleDelGasto(await admin(), c.gasto_id!)).toMatchObject({
      totalCentavos: 27_000,
      diferencia: null,
      aparte: [{ montoCentavos: 9_000, pagado: false, vencimiento }],
    });
  });
});

describe('lo que quedó por pagar aparte', () => {
  it('a su pago no se le ofrece agregar lo que vino: ya está en su compra', async () => {
    const c = await compra(PAGADA);
    const { inicial } = (await compraParaEditar(await admin(), c.id))!;
    const vencimiento = sumarDias(HOY, 3);
    const mas = {
      ...inicial,
      renglones: [articulo(c.forma, '3')],
      diferencia: { como: 'por_pagar' as const, vencimiento },
    };
    await editarLoQueVino(await admin(), mas, unaClave());
    const { data: aparte } = await clienteSecretoDePruebas()
      .from('gastos_por_pagar')
      .select('id')
      .eq('diferencia_de', c.gasto_id!)
      .single();
    const pago = await pagarComoAdmin(aparte!.id, {
      fecha: HOY,
      montoCentavos: 9_000,
      categoriaId: await idDeCategoria('Mercadería'),
    });
    siembra.gastos.push(pago.data!.id);
    expect(await gastoParaCompra(await admin(), pago.data!.id)).toBeNull();
  });
});
