// Santiago, 2026-12-10 (pedido 220): notas de crédito de proveedores.
import { afterAll, describe, expect, it } from 'vitest';
import { compraParaEditar } from '../../src/lib/compras/edicion';
import { editarLoQueVino } from '../../src/lib/compras/escritura';
import { diaEnArgentina } from '../../src/lib/fechas';
import { pagar, pagosPendientes } from '../../src/lib/gastos/pagos';
import { cargarNotaDeCredito, saldosAFavor } from '../../src/lib/proveedores/notasDeCredito';
import type { Json } from '../../src/lib/supabase/tipos';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import { sembrarPorPagar } from '../gastos-de-prueba';
import { clienteComo } from '../sesiones';

const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar());

const HOY = diaEnArgentina(new Date());
const admin = () => clienteComo('admin');
const saldoDe = async (id: string) => (await saldosAFavor(await admin())).get(id) ?? 0;

async function conNota(monto = '3.000') {
  const proveedor = await siembra.proveedor();
  const nota = await cargarNotaDeCredito(await admin(), {
    proveedorId: proveedor.id,
    fecha: HOY,
    monto,
    comprobante: 'NC-0001',
  });
  if (!nota.ok) throw new Error(nota.mensaje);
  return proveedor.id;
}

async function porPagarDe(proveedorId: string) {
  const { id } = await sembrarPorPagar({ proveedorId, categoria: 'Mercadería', vencimiento: HOY });
  siembra.porPagar.push(id);
  return id;
}

describe('notas de crédito', () => {
  it('queda como saldo a favor y resta en Mercadería el mes en que llega', async () => {
    const id = await conNota();
    expect(await saldoDe(id)).toBe(300_000);
    const { data } = await clienteSecretoDePruebas()
      .from('gastos')
      .select('fecha, monto_centavos, comprobante, categoria:categorias_de_gasto(es_mercaderia)')
      .eq('proveedor_id', id)
      .eq('es_nota_de_credito', true);
    expect(data).toEqual([
      {
        fecha: HOY,
        monto_centavos: -300_000,
        comprobante: 'NC-0001',
        categoria: { es_mercaderia: true },
      },
    ]);
  });

  it('se usa como parte del pago de una compra siguiente', async () => {
    const id = await conNota();
    const porPagarId = await porPagarDe(id);
    const pendiente = (await pagosPendientes(await admin())).find((p) => p.id === porPagarId);
    expect(pendiente?.proveedor_id).toBe(id);
    const datos = { porPagarId, fecha: HOY, monto: '8.000', medioDePago: 'transferencia' as const };
    const pagado = await pagar(await admin(), { ...datos, credito: '1.000', clave: unaClave() });
    expect(pagado.ok).toBe(true);
    expect(await saldoDe(id)).toBe(200_000);
  });

  it('no se usa más saldo del que hay', async () => {
    const id = await conNota('500');
    const porPagarId = await porPagarDe(id);
    const datos = { porPagarId, fecha: HOY, monto: '8.000', medioDePago: 'transferencia' as const };
    const pagado = await pagar(await admin(), { ...datos, credito: '1.000', clave: unaClave() });
    expect(pagado).toEqual({
      ok: false,
      mensaje: 'No te alcanza el saldo a favor de este proveedor.',
    });
  });

  it('caja no carga notas de crédito', async () => {
    const proveedor = await siembra.proveedor();
    const caja = await cargarNotaDeCredito(await clienteComo('caja'), {
      proveedorId: proveedor.id,
      fecha: HOY,
      monto: '100',
      comprobante: '',
    });
    expect(caja.ok).toBe(false);
  });

  it('una compra pagada que vino de menos: «Me dieron una nota de crédito»', async () => {
    const proveedor = await siembra.proveedor();
    const forma = await siembra.forma(proveedor.id);
    const pago: Json = { tipo: 'pagada', medio: 'transferencia', fecha: HOY };
    const renglones = [
      { forma_de_compra_id: forma.id, cantidad: 2, precio_unitario_centavos: 9_000 },
    ];
    const datos = { proveedor_id: proveedor.id, fecha: HOY, clave: unaClave(), pago, renglones };
    const { data: compraId } = await (await admin()).rpc('compras_recibir', { datos });
    const { inicial } = (await compraParaEditar(await admin(), compraId!))!;
    const menos = {
      ...inicial,
      renglones: [{ formaId: forma.id, cantidad: '1', precio: '90' }],
      diferencia: { como: 'nota_de_credito' as const, vencimiento: '' },
    };
    expect((await editarLoQueVino(await admin(), menos, unaClave())).ok).toBe(true);
    expect(await saldoDe(proveedor.id)).toBe(9_000);
  });
});
