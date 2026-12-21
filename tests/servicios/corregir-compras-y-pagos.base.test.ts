// Revisión general (Santiago, 2026-12-21, pedido 241): anular o corregir un pago o una compra no
// cambia lo que se debe, y el saldo a favor sigue siendo de quien es.
import { afterAll, describe, expect, it } from 'vitest';
import { compraPorId, listarCompras } from '../../src/lib/compras/consultas';
import { detalleDelGasto } from '../../src/lib/compras/detalle';
import { compraParaEditar } from '../../src/lib/compras/edicion';
import { anularCompra, cargarCompras, editarLoQueVino } from '../../src/lib/compras/escritura';
import { diaEnArgentina } from '../../src/lib/fechas';
import { anularGasto } from '../../src/lib/gastos/escritura';
import { pagosPendientes, quitadosRecientes, volverAPorPagar } from '../../src/lib/gastos/pagos';
import { teDeben } from '../../src/lib/inicio/lecturasDeProveedores';
import { cargarNotaDeCredito, saldosAFavor } from '../../src/lib/proveedores/notasDeCredito';
import { pagarDeuda } from '../../src/lib/proveedores/pagarDeuda';
import { gastosPorProveedor } from '../../src/lib/reportes/consultas';
import { sumarDias } from '../../src/lib/reportes/periodos';
import type { Json } from '../../src/lib/supabase/tipos';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import { clienteComo } from '../sesiones';

const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar(), 120_000);

const HOY = diaEnArgentina(new Date());
const AYER = sumarDias(HOY, -1);
const VENCE = sumarDias(HOY, 7);
const DIEZ_MIL = 1_000_000;
const PAGADA: Json = { tipo: 'pagada', medio: 'transferencia', fecha: HOY };
const POR_PAGAR: Json = { tipo: 'por_pagar', vencimiento: VENCE };
const admin = () => clienteComo('admin');
const secreto = () => clienteSecretoDePruebas();

type Con = { proveedorId: string; formaId: string };
async function unProveedor(): Promise<Con> {
  const { id } = await siembra.proveedor();
  return { proveedorId: id, formaId: (await siembra.forma(id)).id };
}

/** Una compra de tantas bolsas de $10.000. */
async function comprar({ proveedorId, formaId }: Con, bolsas: number, pago: Json) {
  const renglones = [
    { forma_de_compra_id: formaId, cantidad: bolsas, precio_unitario_centavos: DIEZ_MIL },
  ];
  const datos = { proveedor_id: proveedorId, fecha: HOY, clave: unaClave(), pago, renglones };
  const { data, error } = await (await admin()).rpc('compras_recibir', { datos });
  if (error) throw new Error(`No pude cargar la compra: ${error.message}`);
  return data;
}

type Cambios = { bolsas?: number; factura?: string; como?: string; vencimiento?: string };
async function corregir(compraId: string, { bolsas, factura, como, vencimiento = '' }: Cambios) {
  const { inicial } = (await compraParaEditar(await admin(), compraId))!;
  const renglones = [{ ...inicial.renglones[0]!, ...(bolsas ? { cantidad: String(bolsas) } : {}) }];
  const diferencia = { como: (como ?? inicial.diferencia.como) as 'nota_de_credito', vencimiento };
  const datos = { ...inicial, renglones, factura: factura ?? inicial.factura, diferencia };
  return editarLoQueVino(await admin(), datos, unaClave());
}
async function corregida(compraId: string, cambios: Cambios) {
  const hecho = await corregir(compraId, cambios);
  if (!hecho.ok) throw new Error(hecho.mensaje);
  return hecho.datos.id;
}

const pendientesDe = async (con: Con) =>
  (await pagosPendientes(await admin())).filter((p) => p.proveedor_id === con.proveedorId);
const quitadosDe = async (nombre: string) =>
  (await quitadosRecientes(await admin(), HOY)).filter((p) => p.proveedor === nombre);
const saldoDe = async (con: Con) => (await saldosAFavor(await admin())).get(con.proveedorId) ?? 0;
const nombreDe = async (con: Con) =>
  (await secreto().from('proveedores').select('nombre').eq('id', con.proveedorId).single()).data!
    .nombre;

/** Paga una parte de lo por pagar del proveedor y devuelve ese pago. */
async function pagarUnaParte(con: Con, montoCentavos: number) {
  const ids = (await pendientesDe(con)).map((p) => p.id);
  const como = { medioDePago: 'transferencia' as const, fecha: HOY, clave: unaClave() };
  const datos = { proveedorId: con.proveedorId, ids, montoCentavos, ...como };
  const hecho = await pagarDeuda(await admin(), datos);
  if (!hecho.ok) return hecho;
  const { data } = await secreto().from('gastos').select('id').eq('clave', como.clave).single();
  return { ok: true as const, pagoId: data!.id };
}
async function parte(con: Con, montoCentavos: number) {
  const hecho = await pagarUnaParte(con, montoCentavos);
  if (!hecho.ok) throw new Error(hecho.mensaje);
  return hecho.pagoId;
}
const notaDe = async (con: Con) =>
  (
    await secreto()
      .from('gastos')
      .select('id, fecha, monto_centavos')
      .eq('proveedor_id', con.proveedorId)
      .eq('es_nota_de_credito', true)
      .eq('anulado', false)
      .maybeSingle()
  ).data;
const anotarNota = async (con: Con, monto: string) =>
  cargarNotaDeCredito(await admin(), {
    proveedorId: con.proveedorId,
    fecha: HOY,
    monto,
    comprobante: '',
  });

describe('anular un pago en parte', () => {
  it('lo que quedaba no aparece como algo quitado, ni se puede volver a deber', async () => {
    const con = await unProveedor();
    await comprar(con, 10, POR_PAGAR);
    const pago = await parte(con, 4 * DIEZ_MIL);
    const [resto] = await pendientesDe(con);
    expect((await anularGasto(await admin(), pago, 'Me equivoqué')).ok).toBe(true);
    expect(await quitadosDe(await nombreDe(con))).toEqual([]);
    expect((await volverAPorPagar(await admin(), resto!.id)).ok).toBe(false);
    expect((await pendientesDe(con)).map((p) => p.monto_centavos)).toEqual([10 * DIEZ_MIL]);
  });

  it('si lo que quedaba ya se pagó, dice qué anular primero', async () => {
    const con = await unProveedor();
    await comprar(con, 10, POR_PAGAR);
    const pago = await parte(con, 4 * DIEZ_MIL);
    await parte(con, 6 * DIEZ_MIL);
    expect(await anularGasto(await admin(), pago, 'Me equivoqué')).toEqual({
      ok: false,
      mensaje: 'Primero anulá el pago de lo que quedaba: está en Pagados.',
    });
  });

  it('lo que queda se puede pagar en partes aunque el proveedor esté desactivado', async () => {
    const con = await unProveedor();
    await comprar(con, 10, POR_PAGAR);
    await secreto().from('proveedores').update({ activo: false }).eq('id', con.proveedorId);
    expect(await pagarUnaParte(con, 4 * DIEZ_MIL)).toMatchObject({ ok: true });
    expect((await pendientesDe(con)).map((p) => p.monto_centavos)).toEqual([6 * DIEZ_MIL]);
  });
});

describe('anular una compra corregida', () => {
  it('se anula también lo que se le debía por la corrección', async () => {
    const con = await unProveedor();
    const compra = await comprar(con, 1, PAGADA);
    const nueva = await corregida(compra, { bolsas: 2, como: 'por_pagar', vencimiento: VENCE });
    expect(await pendientesDe(con)).toHaveLength(1);
    expect((await anularCompra(await admin(), nueva, 'No era')).ok).toBe(true);
    expect(await pendientesDe(con)).toEqual([]);
    expect(await quitadosDe(await nombreDe(con))).toEqual([]);
  });

  it('pagada en partes, se anulan todos sus pagos y lo que falta', async () => {
    const con = await unProveedor();
    const compra = await comprar(con, 10, POR_PAGAR);
    await parte(con, 4 * DIEZ_MIL);
    await parte(con, 3 * DIEZ_MIL);
    expect((await anularCompra(await admin(), compra, 'No era')).ok).toBe(true);
    const pagos = secreto().from('gastos').select('id').eq('proveedor_id', con.proveedorId);
    expect((await pagos.eq('anulado', false)).data).toEqual([]);
    expect(await pendientesDe(con)).toEqual([]);
  });
});

describe('corregir una compra pagada en parte', () => {
  it('cambiar solo la factura no pide nada ni cambia lo que se debe', async () => {
    const con = await unProveedor();
    const compra = await comprar(con, 10, POR_PAGAR);
    const pago = await parte(con, 4 * DIEZ_MIL);
    await corregida(compra, { factura: 'A-0001' });
    expect((await pendientesDe(con)).map((p) => p.monto_centavos)).toEqual([6 * DIEZ_MIL]);
    const { data } = await secreto().from('gastos').select('*').eq('id', pago).single();
    expect(data).toMatchObject({ monto_centavos: 4 * DIEZ_MIL, comprobante: 'A-0001' });
  });

  it('si vino más, lo que falta sigue al total nuevo; si vino menos de lo pagado, se pregunta', async () => {
    const con = await unProveedor();
    const compra = await comprar(con, 10, POR_PAGAR);
    await parte(con, 4 * DIEZ_MIL);
    const mas = await corregida(compra, { bolsas: 12 });
    expect((await pendientesDe(con)).map((p) => p.monto_centavos)).toEqual([8 * DIEZ_MIL]);
    expect(await compraParaEditar(await admin(), mas)).toMatchObject({
      pagadoCentavos: 4 * DIEZ_MIL,
      quedanCentavos: 8 * DIEZ_MIL,
    });
    expect((await corregir(mas, { bolsas: 3 })).ok).toBe(false);
  });

  it('en la ficha del pago, cada parte dice lo que se pagó de verdad', async () => {
    const con = await unProveedor();
    const compra = await comprar(con, 1, PAGADA);
    await corregida(compra, { bolsas: 3, como: 'por_pagar', vencimiento: VENCE });
    await parte(con, DIEZ_MIL);
    const { data } = await secreto()
      .from('gastos')
      .select('id')
      .eq('proveedor_id', con.proveedorId)
      .not('compra_id', 'is', null)
      .single();
    expect((await detalleDelGasto(await admin(), data!.id))!.aparte).toMatchObject([
      { montoCentavos: DIEZ_MIL, pagado: true },
      { montoCentavos: DIEZ_MIL, pagado: false },
    ]);
  });
});

describe('la factura y la nota al corregir', () => {
  it('la factura que se anota después llega a Gastos', async () => {
    const con = await unProveedor();
    const compra = await comprar(con, 2, PAGADA);
    await corregida(compra, { factura: 'B-7' });
    const { data } = await secreto()
      .from('gastos')
      .select('comprobante, descripcion')
      .eq('proveedor_id', con.proveedorId)
      .single();
    expect(data).toEqual({ comprobante: 'B-7', descripcion: 'Compra B-7' });
  });

  it('la nota de crédito conserva su fecha', async () => {
    const con = await unProveedor();
    const compra = await corregida(await comprar(con, 4, PAGADA), {
      bolsas: 3,
      como: 'nota_de_credito',
    });
    const antes = await notaDe(con);
    await secreto().from('gastos').update({ fecha: AYER }).eq('id', antes!.id);
    const otra = await corregida(compra, { factura: 'C-1' });
    expect(await notaDe(con)).toMatchObject({ id: antes!.id, fecha: AYER });
    await corregida(otra, { bolsas: 2 });
    expect(await notaDe(con)).toMatchObject({ fecha: AYER, monto_centavos: -2 * DIEZ_MIL });
  });

  it('anulada sola la nota, la compra deja de decir que la tiene', async () => {
    const con = await unProveedor();
    const compra = await corregida(await comprar(con, 4, PAGADA), {
      bolsas: 3,
      como: 'nota_de_credito',
    });
    await anularGasto(await admin(), (await notaDe(con))!.id, 'No la dieron');
    expect((await compraPorId(await admin(), compra))!.diferencia).toBeNull();
  });
});

describe('el proveedor de un pago', () => {
  const cambiarlo = async (gasto: string, proveedor: string) =>
    (await admin()).from('gastos').update({ proveedor_id: proveedor }).eq('id', gasto);

  it('el de una compra no se cambia desde el gasto', async () => {
    const con = await unProveedor();
    const compra = await comprar(con, 1, PAGADA);
    const { gastoId } = (await compraPorId(await admin(), compra))!;
    const otro = await siembra.proveedor();
    expect((await cambiarlo(gastoId!, otro.id)).error?.code).toBe('PG218');
  });

  it('el de un pago hecho con saldo a favor tampoco', async () => {
    const con = await unProveedor();
    await anotarNota(con, '10.000');
    const pago = await comprarConSaldo(con, '10.000');
    await (
      await admin()
    ).rpc('compras_anular', {
      la_compra: pago.compraId,
      motivo: 'Sin lo que vino',
      solo_el_detalle: true,
    });
    const otro = await siembra.proveedor();
    expect((await cambiarlo(pago.gastoId, otro.id)).error?.code).toBe('PG219');
  });
});

/** Nueva compra de $20.000 ya pagada, usando saldo a favor. */
async function comprarConSaldo(con: Con, credito: string) {
  const compra = {
    compraId: '' as const,
    proveedorId: con.proveedorId,
    fecha: HOY,
    renglones: [{ formaId: con.formaId, cantidad: '2', precio: '10.000' }],
    otrosCargos: '',
    factura: '',
    pago: 'pagada' as const,
    medio: 'transferencia' as const,
    fechaDePago: HOY,
    vencimiento: '',
    credito,
    clave: unaClave(),
  };
  const hecho = await cargarCompras(await admin(), { compras: [compra] });
  if (!hecho.ok) throw new Error(hecho.mensaje);
  const compraId = hecho.datos.ids[0]!;
  return { compraId, gastoId: (await compraPorId(await admin(), compraId))!.gastoId! };
}

describe('el saldo a favor', () => {
  it('Nueva compra sabe quién tiene saldo a favor por sus notas', async () => {
    const con = await unProveedor();
    await anotarNota(con, '36.000');
    expect((await teDeben(await admin())).filter((d) => d.proveedorId === con.proveedorId)).toEqual(
      [{ proveedorId: con.proveedorId, proveedor: await nombreDe(con), centavos: 3_600_000 }],
    );
  });

  it('se usa al pagar la compra en el momento, sin pasar de lo que hay', async () => {
    const con = await unProveedor();
    await anotarNota(con, '15.000');
    await comprarConSaldo(con, '10.000');
    expect(await saldoDe(con)).toBe(500_000);
    await expect(comprarConSaldo(con, '10.000')).rejects.toThrow('No te alcanza el saldo a favor');
  });
});

describe('lo que se debe, igual en todos lados', () => {
  it('por pagar con su nota, Compras debe la factura, como Gastos', async () => {
    const con = await unProveedor();
    await corregida(await comprar(con, 6, POR_PAGAR), { bolsas: 3, como: 'nota_de_credito' });
    const filtros = { mes: HOY.slice(0, 7), proveedorId: con.proveedorId };
    const [fila] = await listarCompras(await admin(), filtros);
    expect(fila).toMatchObject({ total_centavos: 3 * DIEZ_MIL, debeCentavos: 6 * DIEZ_MIL });
  });

  it('en Reportes, una nota de crédito no cuenta como un gasto', async () => {
    const con = await unProveedor();
    await comprar(con, 3, PAGADA);
    await anotarNota(con, '10.000');
    const filas = await gastosPorProveedor(await admin(), { desde: HOY, hasta: HOY });
    expect(filas.find((f) => f.proveedor_id === con.proveedorId)).toMatchObject({
      gastos: 1,
      monto_centavos: 2 * DIEZ_MIL,
    });
  });
});
