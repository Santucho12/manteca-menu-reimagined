import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { clienteSecretoDePruebas } from '../clientes';
import { sembrarGramos, sembrarUnidades } from '../costos-de-prueba';
import { sembrarCategoria, sembrarProducto, type CategoriaSembrada } from '../menu-de-prueba';
import { clienteComo } from '../sesiones';
import { borrarVentas, ventaDe } from '../ventas-de-prueba';
import { cambiarElMenu, comoEstaba, editarEnLaBase } from '../ventas-para-editar';

// Puntos 8 y 18 de la revisión general (Santiago, 2026-12-21, pedido 239): corregir el medio de una
// venta la volvía a cobrar al precio de hoy, y sacaba lo que ya no estaba en el menú.
const ventas: string[] = [];
const categorias: string[] = [];
let facturas: CategoriaSembrada;
let cafes: CategoriaSembrada;
let cafe: { id: string };

// Facturas: Docena $18.000 y Unidad $2.000. Café: $3.000. Por peso: 250 g a $5.000.
beforeEach(async () => {
  facturas = await sembrarCategoria({
    presentaciones: ['Docena', 'Unidad'],
    compartidos: [1_800_000, 200_000],
  });
  await sembrarUnidades(facturas, 0, 12);
  await sembrarUnidades(facturas, 1, 1);
  cafes = await sembrarCategoria({
    presentaciones: ['Mediano', 'Por cuarto'],
    compartidos: [300_000, 500_000],
  });
  await sembrarGramos(cafes, 1, 250);
  cafe = await sembrarProducto(cafes, { precios: [null, null] });
  categorias.push(facturas.id, cafes.id);
}, 30_000);

afterAll(() => borrarVentas(ventas, { categoriasDelMenu: categorias }), 30_000);

const surtidas = (cantidad: number) => ({
  surtida: true,
  presentacion_id: facturas.presentaciones[1]!.id,
  cantidad,
  precio_centavos: 200_000,
});
const unCafe = (cantidad: number, precio = 300_000) => ({
  producto_id: cafe.id,
  presentacion_id: cafes.presentaciones[0]!.id,
  cantidad,
  precio_centavos: precio,
});

async function vender(renglones: object[], total: number, resto = {}): Promise<string> {
  const datos = {
    clave: crypto.randomUUID(),
    renglones,
    pagos: [{ medio: 'efectivo', monto_centavos: total }],
    ...resto,
  };
  const { data, error } = await (
    await clienteComo('caja')
  ).rpc('ventas_guardar_mostrador', { datos: datos as never });
  if (error) throw new Error(`${error.code}: ${error.message}`);
  const { id } = data as { id: string };
  ventas.push(id);
  return id;
}

const renglonesDe = async (venta: string) => {
  const { renglones } = await ventaDe(venta);
  return renglones.sort((a, b) => Number(a.subtotal_centavos) - Number(b.subtotal_centavos));
};

describe('editar una venta sin tocar los productos', () => {
  it('con el menú más caro, conserva el total, el precio y el nombre', async () => {
    const venta = await vender([unCafe(2)], 600_000);
    const antes = await renglonesDe(venta);
    await cambiarElMenu(cafes.presentaciones[0]!.id, 400_000);
    await clienteSecretoDePruebas()
      .from('productos')
      .update({ nombre: 'Otro nombre' })
      .eq('id', cafe.id);
    expect(await editarEnLaBase(venta, await comoEstaba(venta), 600_000)).toBeNull();
    expect((await ventaDe(venta)).total_centavos).toBe(600_000);
    expect(await renglonesDe(venta)).toEqual([
      expect.objectContaining({
        descripcion: antes[0]!.descripcion,
        precio_unitario_centavos: 300_000,
        precio_menu_centavos: 300_000,
        subtotal_centavos: 600_000,
        precio_cambiado: false,
      }),
    ]);
  });

  it('lo que ya no se vende sigue en la venta', async () => {
    const venta = await vender([unCafe(1), surtidas(1)], 500_000);
    const secreto = clienteSecretoDePruebas();
    await secreto.from('productos').update({ activo: false }).eq('id', cafe.id);
    await secreto.from('categorias').update({ activo: false }).eq('id', facturas.id);
    expect(await editarEnLaBase(venta, await comoEstaba(venta), 500_000)).toBeNull();
    expect(await renglonesDe(venta)).toHaveLength(2);
  });

  it('lo cobrado por cantidad conserva su subtotal, también si se toca otra cosa', async () => {
    // 14 sueltas: una docena y dos, $22.000. Los cafés van aparte.
    const venta = await vender([surtidas(14), unCafe(1)], 2_500_000);
    await cambiarElMenu(facturas.presentaciones[0]!.id, 2_400_000);
    await cambiarElMenu(facturas.presentaciones[1]!.id, 250_000);
    const renglones = await comoEstaba(venta);
    const conOtroCafe = renglones.map((r) => (r.surtida ? r : { ...r, cantidad: 2 }));
    expect(await editarEnLaBase(venta, conOtroCafe, 2_800_000)).toBeNull();
    expect((await renglonesDe(venta)).map((r) => r.subtotal_centavos)).toEqual([
      600_000, 2_200_000,
    ]);
  });

  it('lo pesado conserva sus gramos y su subtotal', async () => {
    const pesado = {
      producto_id: cafe.id,
      presentacion_id: cafes.presentaciones[1]!.id,
      cantidad: 1,
      gramos: 333,
      precio_centavos: 500_000,
    };
    const venta = await vender([pesado], 666_000);
    await cambiarElMenu(cafes.presentaciones[1]!.id, 900_000);
    const [guardado] = await comoEstaba(venta);
    expect(
      await editarEnLaBase(venta, [{ ...guardado!, cantidad: 1, gramos: 333 }], 666_000),
    ).toBeNull();
    const [renglon] = await renglonesDe(venta);
    expect(renglon).toMatchObject({ subtotal_centavos: 666_000 });
    expect(renglon!.descripcion).toMatch(/\(333 g\)$/);
  });
});

describe('editar los productos de una venta', () => {
  it('lo que estaba va al precio que tenía y lo que se suma, al de hoy', async () => {
    const venta = await vender([unCafe(1)], 300_000);
    await cambiarElMenu(cafes.presentaciones[0]!.id, 400_000);
    const renglones = (await comoEstaba(venta)).map((r) => ({ ...r, cantidad: 3 }));
    expect(
      await editarEnLaBase(venta, [...renglones, surtidas(1)], 3 * 300_000 + 200_000),
    ).toBeNull();
    expect((await renglonesDe(venta)).map((r) => r.precio_unitario_centavos)).toEqual([
      200_000, 300_000,
    ]);
  });

  it('sin el id del renglón, va al precio de hoy, como antes', async () => {
    const venta = await vender([unCafe(1)], 300_000);
    await cambiarElMenu(cafes.presentaciones[0]!.id, 400_000);
    expect(await editarEnLaBase(venta, [unCafe(1)], 300_000)).toBe('PV310');
    expect(await editarEnLaBase(venta, [unCafe(1, 400_000)], 400_000)).toBeNull();
  });

  it('el renglón de otra venta no vale', async () => {
    const venta = await vender([unCafe(1)], 300_000);
    const otra = await vender([unCafe(1)], 300_000);
    expect(await editarEnLaBase(venta, await comoEstaba(otra), 300_000)).toBe('PV326');
  });

  it('y en una venta nueva no se manda ninguno', async () => {
    const venta = await vender([unCafe(1)], 300_000);
    await expect(vender(await comoEstaba(venta), 300_000)).rejects.toThrow('PV304');
  });
});

describe('el precio a mano al editar', () => {
  const aMano = () => ({ ...unCafe(1), precio_especial: 250_000 });

  it('guarda el motivo que se escribe, no el de la edición', async () => {
    const venta = await vender([aMano()], 250_000, { motivo_precio: 'Promo de la tarde' });
    const [guardado] = await comoEstaba(venta);
    const renglon = { ...guardado!, precio_centavos: 300_000, precio_especial: 250_000 };
    const motivo = { motivo_precio: 'Promo de la tarde' };
    expect(await editarEnLaBase(venta, [renglon], 250_000, motivo)).toBeNull();
    expect((await ventaDe(venta)).motivo_precio).toBe('Promo de la tarde');
    expect((await renglonesDe(venta))[0]).toMatchObject({
      precio_cambiado: true,
      precio_menu_centavos: 300_000,
    });
  });

  it('si se saca, vuelve al del menú de cuando se cobró', async () => {
    const venta = await vender([aMano()], 250_000, { motivo_precio: 'Promo de la tarde' });
    await cambiarElMenu(cafes.presentaciones[0]!.id, 400_000);
    const [guardado] = await comoEstaba(venta);
    const renglon = { ...guardado!, precio_centavos: 300_000 };
    expect(await editarEnLaBase(venta, [renglon], 300_000)).toBeNull();
    expect((await renglonesDe(venta))[0]).toMatchObject({
      precio_cambiado: false,
      precio_unitario_centavos: 300_000,
    });
  });
});
