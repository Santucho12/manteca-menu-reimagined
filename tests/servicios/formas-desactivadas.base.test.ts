// Santiago, 2026-12-10: al editar lo que vino, lo de la compra aparece aunque el insumo se haya desactivado.
import { afterAll, describe, expect, it } from 'vitest';
import { formasParaComprar } from '../../src/lib/compras/formas';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras } from '../compras-de-prueba';
import { clienteComo } from '../sesiones';

const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar());

describe('formasParaComprar con lo de la compra', () => {
  it('suma lo pedido aunque su insumo esté desactivado, marcado', async () => {
    const proveedor = await siembra.proveedor();
    const forma = await siembra.forma(proveedor.id);
    await clienteSecretoDePruebas()
      .from('insumos')
      .update({ activo: false })
      .eq('id', forma.insumoId);
    const admin = await clienteComo('admin');
    expect((await formasParaComprar(admin)).some((f) => f.id === forma.id)).toBe(false);
    const conLaCompra = await formasParaComprar(admin, [forma.id]);
    expect(conLaCompra.find((f) => f.id === forma.id)?.insumo).toMatch(/\(desactivado\)$/);
  });
});
