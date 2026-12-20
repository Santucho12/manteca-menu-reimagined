import { afterAll, describe, expect, it } from 'vitest';
import { compraParaEditar } from '../../src/lib/compras/edicion';
import { anularCompra, editarLoQueVino } from '../../src/lib/compras/escritura';
import { compraConSuPago } from '../../src/lib/compras/loPagado';
import { diaEnArgentina } from '../../src/lib/fechas';
import { pagosPendientes } from '../../src/lib/gastos/pagos';
import { cargarNotaDeCredito } from '../../src/lib/proveedores/notasDeCredito';
import { pagarDeuda } from '../../src/lib/proveedores/pagarDeuda';
import { sumarDias } from '../../src/lib/reportes/periodos';
import type { Json } from '../../src/lib/supabase/tipos';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import { clienteComo } from '../sesiones';

// Santiago, 2026-12-20 (pedido 235): la ficha de la compra dice cuánto se pagó y cuánto de eso fue
// con saldo a favor del proveedor.
const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar(), 120_000);

const HOY = diaEnArgentina(new Date());
const VENCE = sumarDias(HOY, 7);
const PAGADA: Json = { tipo: 'pagada', medio: 'transferencia', fecha: HOY };
const POR_PAGAR: Json = { tipo: 'por_pagar', vencimiento: VENCE };
const BOLSA = 5_000_000;
const admin = () => clienteComo('admin');

type Compra = { compraId: string; proveedorId: string };

/** Una compra de tantas bolsas de $50.000, de un proveedor nuevo. */
async function comprar(bolsas: number, pago: Json): Promise<Compra> {
  const { id: proveedorId } = await siembra.proveedor();
  const { id: formaId } = await siembra.forma(proveedorId);
  const renglones = [
    { forma_de_compra_id: formaId, cantidad: bolsas, precio_unitario_centavos: BOLSA },
  ];
  const datos = { proveedor_id: proveedorId, fecha: HOY, clave: unaClave(), pago, renglones };
  const { data, error } = await (await admin()).rpc('compras_recibir', { datos });
  if (error) throw new Error(`No pude cargar la compra: ${error.message}`);
  return { compraId: data, proveedorId };
}

/** Paga esto de lo que se le debe, con esta parte del saldo a favor. */
async function pagar({ proveedorId }: Compra, montoCentavos: number, creditoCentavos = 0) {
  const pendientes = await pagosPendientes(await admin());
  const ids = pendientes.filter((p) => p.proveedor_id === proveedorId).map((p) => p.id);
  const como = { medioDePago: 'transferencia' as const, fecha: HOY, clave: unaClave() };
  const datos = { proveedorId, ids, montoCentavos, creditoCentavos, ...como };
  const hecho = await pagarDeuda(await admin(), datos);
  if (!hecho.ok) throw new Error(hecho.mensaje);
}

const pagoDe = async (compraId: string) => (await compraConSuPago(await admin(), compraId))!.pago;
const pago = (pagadoCentavos: number, conSaldoCentavos = 0, quedanCentavos = 0) => ({
  pagadoCentavos,
  conSaldoCentavos,
  quedanCentavos,
});

describe('lo pagado de una compra', () => {
  it('pagada en el momento: lo que se pagó', async () => {
    const { compraId } = await comprar(3, PAGADA);
    expect(await pagoDe(compraId)).toEqual(pago(3 * BOLSA));
  });

  it('por pagar, nada; pagada con saldo a favor, cuánto fue con el saldo', async () => {
    const compra = await comprar(3, POR_PAGAR);
    expect(await pagoDe(compra.compraId)).toBeNull();
    const nota = { proveedorId: compra.proveedorId, fecha: HOY, monto: '50.000', comprobante: '' };
    await cargarNotaDeCredito(await admin(), nota);
    await pagar(compra, 3 * BOLSA, BOLSA);
    expect(await pagoDe(compra.compraId)).toEqual(pago(3 * BOLSA, BOLSA));
  });

  it('pagada en partes: suma cada pago y dice lo que queda', async () => {
    const compra = await comprar(3, POR_PAGAR);
    await pagar(compra, BOLSA);
    expect(await pagoDe(compra.compraId)).toEqual(pago(BOLSA, 0, 2 * BOLSA));
    await pagar(compra, 4_000_000);
    expect(await pagoDe(compra.compraId)).toEqual(pago(9_000_000, 0, 6_000_000));
    await pagar(compra, 6_000_000);
    expect(await pagoDe(compra.compraId)).toEqual(pago(3 * BOLSA));
  });

  it('si vino de más y se paga después, queda por pagar', async () => {
    const { compraId } = await comprar(2, PAGADA);
    const { inicial } = (await compraParaEditar(await admin(), compraId))!;
    const renglones = [{ ...inicial.renglones[0]!, cantidad: '3' }];
    const diferencia = { como: 'por_pagar' as const, vencimiento: VENCE };
    const datos = { ...inicial, renglones, diferencia };
    const corregida = await editarLoQueVino(await admin(), datos, unaClave());
    if (!corregida.ok) throw new Error(corregida.mensaje);
    expect(await pagoDe(corregida.datos.id)).toEqual(pago(2 * BOLSA, 0, BOLSA));
  });

  it('anulada no dice nada, y la caja no la ve', async () => {
    const { compraId } = await comprar(1, PAGADA);
    expect(await compraConSuPago(await clienteComo('caja'), compraId)).toBeNull();
    await anularCompra(await admin(), compraId, 'No va');
    expect(await pagoDe(compraId)).toBeNull();
  });
});
