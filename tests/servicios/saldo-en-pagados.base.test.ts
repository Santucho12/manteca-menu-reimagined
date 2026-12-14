// Santiago, 2026-12-13 (pedido 223): Pagados dice el saldo a favor que se usó al pagar.
import { afterAll, describe, expect, it } from 'vitest';
import { gastoPorId, listarGastos } from '../../src/lib/gastos/consultas';
import { SiembraDeCompras } from '../compras-de-prueba';
import { sembrarGasto } from '../gastos-de-prueba';
import { clienteComo } from '../sesiones';

const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar());

const DIA = '2019-07-15';

describe('el saldo a favor usado, en Pagados', () => {
  it('cada gasto trae cuánto saldo a favor usó al pagarse', async () => {
    const proveedor = await siembra.proveedor();
    const deMercaderia = { categoria: 'Mercadería', proveedorId: proveedor.id, fecha: DIA };
    const nota = await sembrarGasto({
      ...deMercaderia,
      montoCentavos: -300_000,
      esNotaDeCredito: true,
    });
    siembra.gastos.push(nota.id);
    const pago = await sembrarGasto({
      ...deMercaderia,
      montoCentavos: 800_000,
      creditoUsadoCentavos: 100_000,
    });
    siembra.gastos.push(pago.id);
    const lista = await listarGastos(await clienteComo('admin'), {
      desde: DIA,
      hasta: DIA,
      proveedorId: proveedor.id,
      pagina: 1,
    });
    const usado = (id: string) => lista.filas.find((f) => f.id === id)?.credito_usado_centavos;
    expect(usado(pago.id)).toBe(100_000);
    expect(usado(nota.id)).toBe(0);
    // Pedido 225: la ficha del gasto también lo trae, para su resumen.
    const ficha = await gastoPorId(await clienteComo('admin'), pago.id);
    expect(ficha?.credito_usado_centavos).toBe(100_000);
  });
});
