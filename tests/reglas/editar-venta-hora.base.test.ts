import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { diaEnArgentina } from '../../src/lib/fechas';
import { edicionParaLaBase } from '../../src/lib/ventas/edicion';
import type { RolDePrueba } from '../cuentas';
import { sembrarCategoria, sembrarProducto, type CategoriaSembrada } from '../menu-de-prueba';
import { clienteComo } from '../sesiones';
import { borrarVentas, sembrarVenta, ventaDe } from '../ventas-de-prueba';

// La caja corrige una venta durante la primera hora (pedido 231; antes eran 30 minutos).
const ventas: string[] = [];
let categoria: CategoriaSembrada;
let producto: { id: string };

beforeAll(async () => {
  categoria = await sembrarCategoria({ presentaciones: ['Unidad'] });
  producto = await sembrarProducto(categoria, { precios: [100_000] });
}, 30_000);

afterAll(() => borrarVentas(ventas, { categoriasDelMenu: [categoria.id] }), 30_000);

async function cobradaHace(minutos: number) {
  const cobrada = new Date(Date.now() - minutos * 60_000);
  const { id } = await sembrarVenta({
    origen: 'mostrador',
    fecha: diaEnArgentina(cobrada),
    cerradaEn: cobrada.toISOString(),
    turno: 2,
  });
  ventas.push(id);
  return id;
}

/** La deja en dos unidades y devuelve el código del rechazo, o null si la editó. */
async function editar(rol: RolDePrueba, id: string) {
  const renglon = { productoId: producto.id, presentacionId: categoria.presentaciones[0]!.id };
  const edicion = edicionParaLaBase({
    id,
    renglones: [{ ...renglon, cantidad: 2, precioCentavos: 100_000 }],
    pagos: [{ medio: 'efectivo', montoCentavos: 200_000 }],
    motivo: 'Eran dos',
  });
  const { error } = await (await clienteComo(rol)).rpc('ventas_editar', edicion);
  return error?.code ?? null;
}

describe('hasta cuándo se corrige una venta', () => {
  it('la caja, durante la primera hora', async () => {
    const id = await cobradaHace(45);
    expect(await editar('caja', id)).toBeNull();
    expect(await ventaDe(id)).toMatchObject({ editada: true, total_centavos: 200_000 });
  });

  it('pasada la hora, la caja no; el encargado y el admin, sí', async () => {
    const id = await cobradaHace(61);
    expect(await editar('caja', id)).toBe('PV318');
    expect((await ventaDe(id)).editada).toBe(false);
    expect(await editar('encargado', id)).toBeNull();
    expect(await editar('admin', id)).toBeNull();
  });
});
