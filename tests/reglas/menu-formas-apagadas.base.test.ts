import { afterAll, describe, expect, it } from 'vitest';
import { clienteSecretoDePruebas } from '../clientes';
import type { Json } from '../../src/lib/supabase/tipos';
import {
  borrarMenuDePrueba,
  filaDe,
  nombreDePrueba,
  sembrarCategoria,
  sembrarProducto,
  type CategoriaSembrada,
} from '../menu-de-prueba';
import { clienteComo } from '../sesiones';

// Un producto puede no venderse en alguna forma de su categoria: un cafe que va solo en Grande
// (Santiago, 2026-11-27, pedido 132).
const creadas: string[] = [];
afterAll(() => borrarMenuDePrueba(creadas));

async function cafeteria() {
  const categoria = await sembrarCategoria({ presentaciones: ['Mediano', 'Grande'] });
  creadas.push(categoria.id);
  return categoria;
}

const guardar = async (datos: Json, confirmar = false) =>
  (await clienteComo('admin')).rpc('menu_guardar_producto', { datos, confirmar });

function producto(categoria: CategoriaSembrada, id: string | null, apagadas: number[]) {
  return {
    id,
    categoria_id: categoria.id,
    nombre: nombreDePrueba('Cafe'),
    visible: true,
    precios: [{ presentacion_id: categoria.presentaciones[1]!.id, monto_centavos: 520000 }],
    apagadas: apagadas.map((i) => categoria.presentaciones[i]!.id),
  };
}

async function formasEnVender(productoId: string) {
  const { data, error } = await (await clienteComo('admin')).rpc('catalogo_para_vender');
  expect(error).toBeNull();
  return (data ?? []).filter((f) => f.producto_id === productoId).map((f) => f.presentacion);
}

async function formasEnLaCarta(productoId: string) {
  const { data } = await clienteSecretoDePruebas()
    .from('menu_publico')
    .select('precios')
    .eq('producto_id', productoId)
    .single();
  return ((data?.precios ?? []) as { presentacion: string }[]).map((p) => p.presentacion);
}

describe('formas de venta apagadas en un producto', () => {
  it('una forma apagada no se ofrece en Vender ni sale en la carta', async () => {
    const categoria = await cafeteria();
    const { data, error } = await guardar(producto(categoria, null, [0]));
    expect(error).toBeNull();
    const id = (data as { id: string }).id;
    expect(await formasEnVender(id)).toEqual(['Grande']);
    expect(await formasEnLaCarta(id)).toEqual(['Grande']);
  });

  it('apagar una forma con precio propio le saca el precio; prenderla la vuelve a ofrecer', async () => {
    const categoria = await cafeteria();
    const cafe = await sembrarProducto(categoria, { precios: [400000, 520000] });
    const apagado = { ...producto(categoria, cafe.id, [0]), nombre: cafe.nombre };
    expect((await guardar(apagado)).error).toBeNull();
    const { data: precios } = await clienteSecretoDePruebas()
      .from('precios')
      .select('activo')
      .eq('producto_id', cafe.id)
      .eq('presentacion_id', categoria.presentaciones[0]!.id);
    expect(precios).toEqual([{ activo: false }]);
    const prendido = {
      ...apagado,
      apagadas: [],
      precios: [{ presentacion_id: categoria.presentaciones[0]!.id, monto_centavos: 400000 }],
    };
    expect((await guardar(prendido)).error).toBeNull();
    expect(await formasEnVender(cafe.id)).toEqual(['Mediano', 'Grande']);
  });

  it('no deja apagar todas las formas', async () => {
    const categoria = await cafeteria();
    const { error } = await guardar(producto(categoria, null, [0, 1]));
    expect(error?.code).toBe('PM107');
  });

  it('una forma de otra categoria no se puede apagar', async () => {
    const categoria = await cafeteria();
    const otra = await cafeteria();
    const datos = { ...producto(categoria, null, []), apagadas: [otra.presentaciones[0]!.id] };
    expect((await guardar(datos)).error?.code).toBe('PM106');
  });

  it('el admin lee las formas apagadas de su local; caja no', async () => {
    const categoria = await cafeteria();
    const { data } = await guardar(producto(categoria, null, [0]));
    const id = (data as { id: string }).id;
    const leer = async (rol: 'admin' | 'caja') =>
      (await clienteComo(rol))
        .from('formas_apagadas')
        .select('presentacion_id')
        .eq('producto_id', id);
    expect((await leer('admin')).data).toEqual([
      { presentacion_id: categoria.presentaciones[0]!.id },
    ]);
    expect((await leer('caja')).data ?? []).toEqual([]);
    expect(await filaDe('productos', id)).toMatchObject({ visible: true });
  });
});
