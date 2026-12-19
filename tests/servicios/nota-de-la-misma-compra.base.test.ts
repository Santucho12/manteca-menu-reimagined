// Santiago, 2026-12-19 (pedido 233): la nota de crédito de una compra no paga esa misma compra;
// queda a favor para las otras compras de ese proveedor.
import { afterAll, describe, expect, it } from 'vitest';
import { compraParaEditar } from '../../src/lib/compras/edicion';
import { anularCompra, editarLoQueVino } from '../../src/lib/compras/escritura';
import { diaEnArgentina } from '../../src/lib/fechas';
import { anularGasto } from '../../src/lib/gastos/escritura';
import { pagar, pagosPendientes } from '../../src/lib/gastos/pagos';
import { cargarNotaDeCredito, saldosAFavor } from '../../src/lib/proveedores/notasDeCredito';
import { pagarDeuda } from '../../src/lib/proveedores/pagarDeuda';
import { sumarDias } from '../../src/lib/reportes/periodos';
import type { Json } from '../../src/lib/supabase/tipos';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import { clienteComo } from '../sesiones';

const siembra = new SiembraDeCompras();

// Lo que falta de un pago en parte apunta al por pagar de la compra: se borra antes que ella.
async function borrarLosPagos() {
  const secreto = clienteSecretoDePruebas();
  const deEllos = (tabla: 'gastos' | 'gastos_por_pagar') =>
    secreto.from(tabla).select('id').in('proveedor_id', siembra.proveedores);
  const [pagos, sueltos] = await Promise.all([
    deEllos('gastos').not('por_pagar_id' as never, 'is', null),
    deEllos('gastos_por_pagar').is('compra_id' as never, null),
  ]);
  const idsDePagos = (pagos.data ?? []).map((p) => p.id);
  const idsSueltos = (sueltos.data ?? []).map((s) => s.id);
  await secreto.from('gastos').delete().in('id', idsDePagos);
  await secreto.from('gastos_por_pagar').delete().in('id', idsSueltos);
  await secreto
    .from('auditoria')
    .delete()
    .in('registro_id', [...idsDePagos, ...idsSueltos]);
}

afterAll(async () => {
  await borrarLosPagos();
  await siembra.borrar();
}, 120_000);

const HOY = diaEnArgentina(new Date());
const VENCE = sumarDias(HOY, 7);
const CINCUENTA_MIL = 5_000_000;
const NO_PAGA_LA_SUYA =
  'La nota de crédito de una compra no se usa para pagar esa misma compra: queda a favor para las otras de este proveedor.';
const YA_SE_USO =
  'La nota de crédito de esta compra ya se usó en otro pago: primero anulá ese pago.';

const admin = () => clienteComo('admin');
const saldoDe = async (id: string) => (await saldosAFavor(await admin())).get(id) ?? 0;

type Con = { proveedorId: string; formaId: string };
async function unProveedor(): Promise<Con> {
  const { id } = await siembra.proveedor();
  return { proveedorId: id, formaId: (await siembra.forma(id)).id };
}

/** Una compra por pagar de tantas bolsas de $50.000. */
async function comprar({ proveedorId, formaId }: Con, bolsas: number, vencimiento = VENCE) {
  const pago: Json = { tipo: 'por_pagar', vencimiento };
  const renglones = [
    { forma_de_compra_id: formaId, cantidad: bolsas, precio_unitario_centavos: CINCUENTA_MIL },
  ];
  const datos = { proveedor_id: proveedorId, fecha: HOY, clave: unaClave(), pago, renglones };
  const { data, error } = await (await admin()).rpc('compras_recibir', { datos });
  if (error) throw new Error(`No pude cargar la compra: ${error.message}`);
  const { porPagarId } = (await compraParaEditar(await admin(), data))!;
  return { compraId: data, porPagarId: porPagarId! };
}

/** Corrige lo que vino; si vino menos, la diferencia es una nota de crédito. */
async function vino(compraId: string, bolsas: number) {
  const { inicial } = (await compraParaEditar(await admin(), compraId))!;
  const renglones = [{ ...inicial.renglones[0]!, cantidad: String(bolsas) }];
  const diferencia = { como: 'nota_de_credito' as const, vencimiento: '' };
  return editarLoQueVino(await admin(), { ...inicial, renglones, diferencia }, unaClave());
}

/** El caso de Santiago: pidió por $200.000 y vino por $150.000. */
async function compraConSuNota(con: Con, vencimiento = VENCE) {
  const { compraId, porPagarId } = await comprar(con, 4, vencimiento);
  const corregida = await vino(compraId, 3);
  if (!corregida.ok) throw new Error(corregida.mensaje);
  return { compraId: corregida.datos.id, porPagarId };
}

async function pagarla(porPagarId: string, credito = '', clave = unaClave()) {
  const datos = { porPagarId, fecha: HOY, monto: '200.000', medioDePago: 'transferencia' as const };
  return pagar(await admin(), { ...datos, credito, clave });
}

async function pagarVarias(
  con: Con,
  ids: string[],
  montoCentavos: number,
  creditoCentavos: number,
) {
  const datos = { proveedorId: con.proveedorId, ids, montoCentavos, creditoCentavos };
  const como = { medioDePago: 'transferencia' as const, fecha: HOY, clave: unaClave() };
  return pagarDeuda(await admin(), { ...datos, ...como });
}

const otraNota = async (con: Con, monto: string) =>
  cargarNotaDeCredito(await admin(), {
    proveedorId: con.proveedorId,
    fecha: HOY,
    monto,
    comprobante: '',
  });

const pendientesDe = async (con: Con) =>
  (await pagosPendientes(await admin())).filter((p) => p.proveedor_id === con.proveedorId);

async function creditoDelPago(porPagarId: string) {
  const { data } = await clienteSecretoDePruebas()
    .from('gastos')
    .select('credito_usado_centavos')
    .eq('por_pagar_id', porPagarId)
    .eq('anulado', false);
  return (data ?? []).map((g) => g.credito_usado_centavos);
}

describe('la nota de crédito de una compra no paga esa misma compra', () => {
  it('al pagarla, su nota no se puede usar ni se ofrece', async () => {
    const con = await unProveedor();
    const { porPagarId } = await compraConSuNota(con);
    expect(await pendientesDe(con)).toMatchObject([
      { id: porPagarId, saldo_a_favor: 0, saldo_de_su_nota: CINCUENTA_MIL },
    ]);
    expect(await pagarla(porPagarId, '50.000')).toEqual({ ok: false, mensaje: NO_PAGA_LA_SUYA });
    expect((await pagarla(porPagarId)).ok).toBe(true);
    expect(await saldoDe(con.proveedorId)).toBe(CINCUENTA_MIL);
  });

  it('paga otra compra del mismo proveedor', async () => {
    const con = await unProveedor();
    await compraConSuNota(con);
    const otra = await comprar(con, 2, HOY);
    expect((await pendientesDe(con))[0]).toMatchObject({
      id: otra.porPagarId,
      saldo_a_favor: CINCUENTA_MIL,
      saldo_de_su_nota: 0,
    });
    expect((await pagarla(otra.porPagarId, '50.000')).ok).toBe(true);
    expect(await saldoDe(con.proveedorId)).toBe(0);
  });

  it('un toque repetido con saldo es el mismo pago', async () => {
    const con = await unProveedor();
    await compraConSuNota(con);
    const otra = await comprar(con, 2);
    const clave = unaClave();
    const primero = await pagarla(otra.porPagarId, '50.000', clave);
    expect(primero.ok).toBe(true);
    expect(await pagarla(otra.porPagarId, '50.000', clave)).toEqual(primero);
  });

  it('con otra nota, se usa la otra y nada más', async () => {
    const con = await unProveedor();
    const { porPagarId } = await compraConSuNota(con);
    await otraNota(con, '30.000');
    expect(await pendientesDe(con)).toMatchObject([
      { saldo_a_favor: 3_000_000, saldo_de_su_nota: CINCUENTA_MIL },
    ]);
    expect(await pagarla(porPagarId, '40.000')).toEqual({ ok: false, mensaje: NO_PAGA_LA_SUYA });
    expect((await pagarla(porPagarId, '30.000')).ok).toBe(true);
  });

  it('lo que usó otra compra sale primero de la nota de esta', async () => {
    const con = await unProveedor();
    const { porPagarId } = await compraConSuNota(con);
    await otraNota(con, '30.000');
    const otra = await comprar(con, 1);
    await pagarla(otra.porPagarId, '30.000');
    expect(await pendientesDe(con)).toMatchObject([
      { saldo_a_favor: 3_000_000, saldo_de_su_nota: 2_000_000 },
    ]);
    expect((await pagarla(porPagarId, '30.000')).ok).toBe(true);
  });

  it('lo que falta de un pago en parte tampoco la usa, ni lo que ya se usó', async () => {
    const con = await unProveedor();
    const { porPagarId } = await compraConSuNota(con);
    await otraNota(con, '30.000');
    expect((await pagarVarias(con, [porPagarId], 10_000_000, 3_000_000)).ok).toBe(true);
    const [resto] = await pendientesDe(con);
    expect(resto).toMatchObject({ saldo_a_favor: 0, saldo_de_su_nota: CINCUENTA_MIL });
    expect(await pagarla(resto!.id, '10.000')).toEqual({ ok: false, mensaje: NO_PAGA_LA_SUYA });
  });
});

describe('al pagar varias juntas', () => {
  it('el saldo va a la otra, aunque sea la más nueva', async () => {
    const con = await unProveedor();
    const suya = await compraConSuNota(con, HOY);
    const otra = await comprar(con, 2);
    const ids = [suya.porPagarId, otra.porPagarId];
    expect((await pagarVarias(con, ids, 30_000_000, CINCUENTA_MIL)).ok).toBe(true);
    expect(await creditoDelPago(suya.porPagarId)).toEqual([0]);
    expect(await creditoDelPago(otra.porPagarId)).toEqual([CINCUENTA_MIL]);
  });

  it('si no entra en las otras, no paga nada y dice hasta cuánto', async () => {
    const con = await unProveedor();
    const suya = await compraConSuNota(con, HOY);
    const otra = await comprar(con, 2);
    const ids = [suya.porPagarId, otra.porPagarId];
    expect(await pagarVarias(con, ids, 22_000_000, CINCUENTA_MIL)).toEqual({
      ok: false,
      mensaje:
        'Acá podés usar hasta $20.000,00 del saldo a favor: la nota de crédito de una compra no se usa para pagar esa misma compra.',
    });
    expect(await pagarVarias(con, [suya.porPagarId], 20_000_000, CINCUENTA_MIL)).toEqual({
      ok: false,
      mensaje: NO_PAGA_LA_SUYA,
    });
    expect(await pendientesDe(con)).toHaveLength(2);
  });

  it('más saldo del que tiene se sigue rechazando por eso', async () => {
    const con = await unProveedor();
    const { porPagarId } = await comprar(con, 2);
    await otraNota(con, '30.000');
    expect(await pagarVarias(con, [porPagarId], 10_000_000, 4_000_000)).toEqual({
      ok: false,
      mensaje: 'No le alcanza el saldo a favor.',
    });
  });
});

describe('la nota de crédito sigue a su compra', () => {
  it('pagada y vuelta a editar, la nota no se duplica', async () => {
    const con = await unProveedor();
    const { compraId, porPagarId } = await compraConSuNota(con);
    await pagarla(porPagarId);
    expect((await vino(compraId, 3)).ok).toBe(true);
    expect(await saldoDe(con.proveedorId)).toBe(CINCUENTA_MIL);
  });

  it('anular la compra anula su nota', async () => {
    const con = await unProveedor();
    const { compraId } = await compraConSuNota(con);
    expect((await anularCompra(await admin(), compraId, 'Cargada de más')).ok).toBe(true);
    expect(await saldoDe(con.proveedorId)).toBe(0);
  });

  it('si ya pagó otra compra, no se saca ni se achica; editar sin cambiarla, sí', async () => {
    const con = await unProveedor();
    const suya = await compraConSuNota(con);
    const otra = await comprar(con, 2);
    await pagarla(otra.porPagarId, '50.000');
    expect(await anularCompra(await admin(), suya.compraId, 'Cargada de más')).toEqual({
      ok: false,
      mensaje: YA_SE_USO,
    });
    expect(await vino(suya.compraId, 4)).toEqual({ ok: false, mensaje: YA_SE_USO });
    expect((await vino(suya.compraId, 3)).ok).toBe(true);
    expect(await saldoDe(con.proveedorId)).toBe(0);
  });

  it('una nota suelta ya usada tampoco se anula', async () => {
    const con = await unProveedor();
    await otraNota(con, '30.000');
    const otra = await comprar(con, 2);
    await pagarla(otra.porPagarId, '10.000');
    const { data: nota } = await clienteSecretoDePruebas()
      .from('gastos')
      .select('id')
      .eq('proveedor_id', con.proveedorId)
      .eq('es_nota_de_credito', true)
      .single();
    expect(await anularGasto(await admin(), nota!.id, 'Estaba mal')).toEqual({
      ok: false,
      mensaje: 'Esa nota de crédito ya se usó en un pago: primero anulá ese pago.',
    });
  });
});
