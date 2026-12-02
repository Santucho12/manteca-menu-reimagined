// Verificacion funcional, Compras, hallazgo #8: ver docs/verificacion-panel.md.
// Desde el pedido 118 los pedidos sin recibir estan en la ficha del proveedor: el mas viejo
// primero, y uno anulado no se cuela entre ellos.
import { afterAll, describe, expect, it } from 'vitest';
import { pedidosDelProveedor } from '../../src/lib/compras/detalle';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import { clienteComo } from '../sesiones';

const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar());

describe('verificacion · compras · orden de los pedidos', () => {
  it('#8 · los pedidos por recibir van del mas viejo al mas nuevo, sin el anulado', async () => {
    const proveedor = await siembra.proveedor();
    const forma = await siembra.forma(proveedor.id);
    const admin = await clienteComo('admin');
    const pedir = async () =>
      (
        await admin.rpc('compras_pedir', {
          datos: {
            proveedor_id: proveedor.id,
            clave: unaClave(),
            renglones: [{ forma_de_compra_id: forma.id, cantidad: 1 }],
          },
        })
      ).data!;
    const primero = await pedir();
    const anulado = await pedir();
    const ultimo = await pedir();
    await admin.rpc('compras_anular', { la_compra: anulado, motivo: 'No va' });
    const ids = (await pedidosDelProveedor(admin, proveedor.id)).map((p) => p.id);
    expect(ids).toEqual([primero, ultimo]);
  });
});
