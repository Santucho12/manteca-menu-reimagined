// Santiago, 2026-12-17 (pedido 227): pagarle a un proveedor varias cosas juntas o un monto; lo que
// no alcanza queda pagado en parte y sigue por pagar con lo que falta.
import { afterAll, describe, expect, it } from 'vitest';
import { pagosPendientes } from '../../src/lib/gastos/pagos';
import { pagarDeuda, type DatosDeLaDeuda } from '../../src/lib/proveedores/pagarDeuda';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras } from '../compras-de-prueba';
import { borrarGastos, sembrarPorPagar } from '../gastos-de-prueba';
import { clienteComo } from '../sesiones';

const siembra = new SiembraDeCompras();
const proveedores: string[] = [];

afterAll(async () => {
  const secreto = clienteSecretoDePruebas();
  const [gastos, porPagar] = await Promise.all([
    secreto.from('gastos').select('id').in('proveedor_id', proveedores),
    secreto.from('gastos_por_pagar').select('id').in('proveedor_id', proveedores),
  ]);
  await borrarGastos({
    gastos: (gastos.data ?? []).map((g) => g.id),
    porPagar: (porPagar.data ?? []).map((p) => p.id),
  });
  await siembra.borrar();
});

// Tres facturas de $150.000 de un proveedor nuevo, que vencen una por día.
async function tresFacturas() {
  const proveedor = await siembra.proveedor();
  proveedores.push(proveedor.id);
  const factura = (dia: number) =>
    sembrarPorPagar({
      proveedorId: proveedor.id,
      categoria: 'Mercadería',
      montoCentavos: 15_000_000,
      vencimiento: `2099-01-0${dia}`,
      descripcion: `Factura ${dia}`,
    });
  const ids = [(await factura(1)).id, (await factura(2)).id, (await factura(3)).id];
  return { proveedorId: proveedor.id, ids };
}

const datos = (proveedorId: string, ids: string[], montoCentavos: number): DatosDeLaDeuda => ({
  proveedorId,
  ids,
  montoCentavos,
  medioDePago: 'transferencia',
  fecha: '2026-12-17',
  clave: crypto.randomUUID(),
});

async function pagosDe(proveedorId: string) {
  const { data } = await clienteSecretoDePruebas()
    .from('gastos')
    .select('id, monto_centavos, anulado, por_pagar_id')
    .eq('proveedor_id', proveedorId)
    .order('monto_centavos', { ascending: false });
  return data ?? [];
}

const deudaDe = async (proveedorId: string) =>
  (await pagosPendientes(await clienteComo('admin'))).filter((p) => p.proveedor_id === proveedorId);

describe('pagar la deuda a un proveedor', () => {
  it('reparte de lo más viejo a lo más nuevo y deja lo que falta por pagar', async () => {
    const { proveedorId, ids } = await tresFacturas();
    const hecho = await pagarDeuda(await clienteComo('admin'), datos(proveedorId, ids, 35_000_000));
    expect(hecho.ok).toBe(true);
    expect((await pagosDe(proveedorId)).map((p) => p.monto_centavos)).toEqual([
      15_000_000, 15_000_000, 5_000_000,
    ]);
    expect(await deudaDe(proveedorId)).toMatchObject([
      { descripcion: 'Factura 3', monto_centavos: 10_000_000, original_centavos: 15_000_000 },
    ]);
  });

  it('paga solo lo tildado', async () => {
    const { proveedorId, ids } = await tresFacturas();
    await pagarDeuda(await clienteComo('admin'), datos(proveedorId, [ids[1]!], 15_000_000));
    expect((await deudaDe(proveedorId)).map((p) => p.descripcion)).toEqual([
      'Factura 1',
      'Factura 3',
    ]);
  });

  it('no deja pagar más de lo que se debe', async () => {
    const { proveedorId, ids } = await tresFacturas();
    const hecho = await pagarDeuda(await clienteComo('admin'), datos(proveedorId, ids, 50_000_000));
    expect(hecho).toEqual({ ok: false, mensaje: 'Le debés $450.000,00: no le podés pagar más.' });
    expect(await pagosDe(proveedorId)).toEqual([]);
  });

  it('lo que ya no está por pagar, o es de otro proveedor, no se paga', async () => {
    const { proveedorId, ids } = await tresFacturas();
    const otro = await tresFacturas();
    const hecho = await pagarDeuda(
      await clienteComo('admin'),
      datos(proveedorId, [ids[0]!, otro.ids[0]!], 30_000_000),
    );
    expect(hecho.ok).toBe(false);
    expect(await pagosDe(proveedorId)).toEqual([]);
  });

  it('mandarlo dos veces con la misma clave no paga dos veces', async () => {
    const { proveedorId, ids } = await tresFacturas();
    const pedido = datos(proveedorId, ids, 20_000_000);
    await pagarDeuda(await clienteComo('admin'), pedido);
    await pagarDeuda(await clienteComo('admin'), pedido);
    expect(await pagosDe(proveedorId)).toHaveLength(2);
  });

  it('caja no le paga a proveedores', async () => {
    const { proveedorId, ids } = await tresFacturas();
    const hecho = await pagarDeuda(await clienteComo('caja'), datos(proveedorId, ids, 15_000_000));
    expect(hecho.ok).toBe(false);
    expect(await pagosDe(proveedorId)).toEqual([]);
  });
});

describe('anular un pago en parte', () => {
  async function pagadaEnParte() {
    const { proveedorId, ids } = await tresFacturas();
    await pagarDeuda(await clienteComo('admin'), datos(proveedorId, [ids[0]!], 5_000_000));
    const [pago] = await pagosDe(proveedorId);
    return { proveedorId, pago: pago! };
  }

  const anular = async (id: string) =>
    (await clienteComo('admin'))
      .from('gastos')
      .update({ anulado: true, motivo_anulacion: 'Me equivoqué' })
      .eq('id', id);

  it('anula también lo que quedó, y la factura vuelve entera', async () => {
    const { proveedorId, pago } = await pagadaEnParte();
    expect((await anular(pago.id)).error).toBeNull();
    const deuda = await deudaDe(proveedorId);
    expect(deuda.map((p) => [p.descripcion, p.monto_centavos])).toEqual([
      ['Factura 1', 15_000_000],
      ['Factura 2', 15_000_000],
      ['Factura 3', 15_000_000],
    ]);
  });

  it('si lo que quedó ya se pagó, primero se anula ese pago', async () => {
    const { proveedorId, pago } = await pagadaEnParte();
    const [resto] = await deudaDe(proveedorId);
    await pagarDeuda(await clienteComo('admin'), datos(proveedorId, [resto!.id], 10_000_000));
    expect((await anular(pago.id)).error?.code).toBe('PG232');
  });
});
