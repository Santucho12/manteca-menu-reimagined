import { afterAll, describe, expect, it } from 'vitest';
import { diaEnArgentina } from '../../src/lib/fechas';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import { idDeCategoria, pagarComoAdmin } from '../gastos-de-prueba';
import { clienteComo } from '../sesiones';

// Lo por pagar de una compra con lo que vino se paga por lo que suma la compra: el gasto y su
// detalle no pueden quedar con montos distintos (revisión de Gastos, Santiago, 2026-11-28).

const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar());

const HOY = diaEnArgentina(new Date());
const admin = () => clienteComo('admin');

/** Una compra de $9.000 que queda por pagar: devuelve lo por pagar. */
async function compraPorPagar() {
  const proveedor = await siembra.proveedor();
  const forma = await siembra.forma(proveedor.id);
  const datos = {
    proveedor_id: proveedor.id,
    fecha: HOY,
    clave: unaClave(),
    pago: { tipo: 'por_pagar', vencimiento: '2099-01-10' },
    renglones: [{ forma_de_compra_id: forma.id, cantidad: 1, precio_unitario_centavos: 9_000 }],
  };
  const { data: compraId, error } = await (await admin()).rpc('compras_recibir', { datos });
  if (error) throw new Error(`No pude cargar la compra: ${error.message}`);
  const { data } = await clienteSecretoDePruebas()
    .from('compras')
    .select('por_pagar_id')
    .eq('id', compraId!)
    .single();
  return { compraId: compraId!, porPagarId: data!.por_pagar_id as string };
}

async function pagar(porPagarId: string, montoCentavos: number) {
  const categoriaId = await idDeCategoria('Mercadería');
  const { data, error } = await pagarComoAdmin(porPagarId, {
    fecha: HOY,
    montoCentavos,
    categoriaId,
  });
  if (error) throw new Error(`No pude pagar: ${error.message}`);
  return data.id;
}

const montoDe = async (gastoId: string) =>
  (
    await clienteSecretoDePruebas()
      .from('gastos')
      .select('monto_centavos')
      .eq('id', gastoId)
      .single()
  ).data!.monto_centavos;

describe('el pago de una compra que estaba por pagar', () => {
  it('se paga por lo que suma la compra, aunque se mande otro monto', async () => {
    const { porPagarId } = await compraPorPagar();
    const gasto = await pagar(porPagarId, 5_000);
    expect(await montoDe(gasto)).toBe(9_000);
  });

  it('después no se le cambia el monto: sale de lo que vino', async () => {
    const { porPagarId } = await compraPorPagar();
    const gasto = await pagar(porPagarId, 9_000);
    const { error } = await (
      await admin()
    )
      .from('gastos')
      .update({ monto_centavos: 7_000 })
      .eq('id', gasto);
    expect(error?.code).toBe('PG212');
    expect(await montoDe(gasto)).toBe(9_000);
  });

  it('Próximos pagos sabe de qué compra es, para ofrecer anularla', async () => {
    const { compraId, porPagarId } = await compraPorPagar();
    const { data } = await (await admin()).rpc('pagos_pendientes');
    const fila = (data ?? []).find((p) => p.id === porPagarId);
    expect(fila?.compra_id).toBe(compraId);
  });
});
