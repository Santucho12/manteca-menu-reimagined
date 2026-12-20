import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { leerPreciosBajados } from '../../src/lib/inicio/lecturasDeVentas';
import { sembrarVentaCompleta, type VentaCompleta } from '../apartados-de-prueba';
import { clienteComo } from '../sesiones';
import { borrarVentas, productoParaVender, type ParaVender } from '../ventas-de-prueba';

// Lo cobrado hoy por debajo del menú (Santiago, 2026-11-21, pedido 104), leído desde las ventas del
// día (pedido 234). El día es viejo a propósito: no tiene otras ventas.
const HOY = '2024-03-05';
let producto: ParaVender;
const ventas: string[] = [];

async function vender(cambios: Partial<VentaCompleta> = {}, precioCambiado = true) {
  const renglones = [{ producto, cantidad: 1, precioCentavos: 60_000, precioCambiado }];
  const id = await sembrarVentaCompleta({ fecha: HOY, renglones, ...cambios });
  ventas.push(id);
  return id;
}

beforeAll(async () => {
  producto = await productoParaVender();
});
afterAll(() => borrarVentas(ventas, { categoriasDelMenu: [producto.categoriaId] }));

describe('los precios bajados de hoy', () => {
  it('trae lo cobrado más barato con su motivo, y nada más', async () => {
    const barata = await vender({ motivoPrecio: 'Promo' });
    await vender({ fecha: '2024-03-04' });
    await vender({ anulada: { por: 'admin', motivo: 'Mal cobrada' } });
    await vender({}, false);
    const esperado = {
      ventaId: barata,
      descripcion: producto.texto,
      cobradoCentavos: 60_000,
      menuCentavos: 100_000,
      motivo: 'Promo',
    };
    for (const rol of ['admin', 'encargado'] as const) {
      expect(await leerPreciosBajados(await clienteComo(rol), HOY)).toEqual([esperado]);
    }
  });

  it('de una venta con varios, trae cada uno; los de otro local no se ven', async () => {
    const dia = '2024-03-06';
    const uno = { producto, cantidad: 1, precioCentavos: 50_000, precioCambiado: true };
    const renglones = [uno, { ...uno, precioCentavos: 70_000 }];
    await vender({ fecha: dia, renglones });
    const bajados = await leerPreciosBajados(await clienteComo('admin'), dia);
    expect(bajados.map((b) => b.cobradoCentavos).sort()).toEqual([50_000, 70_000]);
    expect(await leerPreciosBajados(await clienteComo('adminOtroLocal'), dia)).toEqual([]);
  });
});
