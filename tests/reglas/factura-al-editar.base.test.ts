import { afterAll, describe, expect, it } from 'vitest';
import { diaEnArgentina } from '../../src/lib/fechas';
import type { Json } from '../../src/lib/supabase/tipos';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import { clienteComo } from '../sesiones';

// Santiago, 2026-11-30 (pedido 199): al pedir todavía no hay factura; llega con la mercadería y se
// anota al editar la compra.
const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar(), 120_000);

const HOY = diaEnArgentina(new Date());
const admin = () => clienteComo('admin');

async function unaCompra() {
  const proveedor = await siembra.proveedor();
  const forma = await siembra.forma(proveedor.id);
  const renglones = [
    { forma_de_compra_id: forma.id, cantidad: 2, precio_unitario_centavos: 1_000 },
  ];
  const pago = { tipo: 'pagada', medio: 'transferencia', fecha: HOY };
  const compra = { proveedor_id: proveedor.id, fecha: HOY, renglones, pago, clave: unaClave() };
  const datos = { compras: [compra] } as Json;
  const { data } = await (await admin()).rpc('compras_cargar_varias', { datos });
  return { id: data![0]!, renglones };
}

async function editar(compraId: string, renglones: object[], extra: object = {}) {
  const datos = { compra_id: compraId, renglones, clave: unaClave(), ...extra } as Json;
  const { data, error } = await (await admin()).rpc('compras_editar', { datos });
  if (error) throw new Error(error.message);
  return data!;
}

const facturaDe = async (id: string) =>
  (await clienteSecretoDePruebas().from('compras').select('factura').eq('id', id).single()).data!
    .factura;

describe('la factura al editar la compra', () => {
  it('se anota la que llegó, y se conserva si no se manda', async () => {
    const { id, renglones } = await unaCompra();
    const conFactura = await editar(id, renglones, { factura: ' A-0001-00000123 ' });
    expect(await facturaDe(conFactura)).toBe('A-0001-00000123');
    const sinMandarla = await editar(conFactura, renglones);
    expect(await facturaDe(sinMandarla)).toBe('A-0001-00000123');
  });

  it('vacía, la compra queda sin factura', async () => {
    const { id, renglones } = await unaCompra();
    const conFactura = await editar(id, renglones, { factura: 'B-1' });
    expect(await facturaDe(await editar(conFactura, renglones, { factura: '' }))).toBeNull();
  });
});
