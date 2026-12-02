import { afterAll, describe, expect, it } from 'vitest';
import { cuantosPagadosDelAnio, idsPorPagarDelProveedor } from '../../src/lib/gastos/proveedores';
import { SiembraDeCompras } from '../compras-de-prueba';
import { sembrarGasto, sembrarPorPagar, pagarComoAdmin, idDeCategoria } from '../gastos-de-prueba';
import { clienteComo } from '../sesiones';

// Lo que lee la ficha de un proveedor (Santiago, 2026-11-26, pedido 124).
const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar(), 120_000);

const HOY = '2026-11-26';

describe('la ficha de un proveedor', () => {
  it('cuenta lo pagado del año sin lo anulado ni lo de otro año', async () => {
    const proveedor = await siembra.proveedor();
    for (const semilla of [{}, {}, { anulado: true }, { fecha: '2025-12-31' }]) {
      const gasto = await sembrarGasto({ proveedorId: proveedor.id, fecha: HOY, ...semilla });
      siembra.gastos.push(gasto.id);
    }
    expect(await cuantosPagadosDelAnio(await clienteComo('admin'), proveedor.id, HOY)).toBe(2);
    expect(await cuantosPagadosDelAnio(await clienteComo('caja'), proveedor.id, HOY)).toBe(0);
  });

  it('trae lo que se le debe: ni lo pagado ni lo de otro', async () => {
    const proveedor = await siembra.proveedor();
    const categoriaId = await idDeCategoria('Mercadería');
    const anotar = async () => {
      const semilla = { categoriaId, proveedorId: proveedor.id, montoCentavos: 5_000 };
      const { id } = await sembrarPorPagar(semilla);
      siembra.porPagar.push(id);
      return id;
    };
    const debida = await anotar();
    const pagada = await anotar();
    const pago = await pagarComoAdmin(pagada, { fecha: HOY, montoCentavos: 5_000, categoriaId });
    siembra.gastos.push(pago.data!.id);
    const ids = await idsPorPagarDelProveedor(await clienteComo('admin'), proveedor.id);
    expect([...ids]).toEqual([debida]);
  });
});
