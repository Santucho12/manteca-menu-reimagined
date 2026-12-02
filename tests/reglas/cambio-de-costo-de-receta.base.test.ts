import { afterAll, describe, expect, it } from 'vitest';
import { SiembraDeCostos, sembrarUnidades, type DatosDeReceta } from '../costos-de-prueba';
import { clienteComo } from '../sesiones';

// Pedido 141: al guardar una receta, la base anota cuanto movio el costo el cambio, con los
// mismos precios de insumos antes y despues, para que Inicio avise un cambio fuerte.
const siembra = new SiembraDeCostos();
afterAll(() => siembra.borrar());

async function guardar(datos: DatosDeReceta) {
  const { data, error } = await (await clienteComo('admin')).rpc('recetas_guardar', { datos });
  expect(error).toBeNull();
  return data as string;
}

async function cambioDe(recetaId: string) {
  const { data, error } = await (
    await clienteComo('admin')
  )
    .from('recetas')
    .select('cambio_de_costo_porcentaje, fecha_del_cambio_de_costo')
    .eq('id', recetaId)
    .single();
  expect(error).toBeNull();
  return data!;
}

// Harina a 128 centavos el gramo.
async function receta() {
  const { categoria, producto } = await siembra.menu();
  await sembrarUnidades(categoria, 0, 1);
  const harina = await siembra.insumo(3_200_000, 25_000);
  const base = { producto_id: producto.id, rinde: 4, desperdicio_porcentaje: 0 };
  return { base, harina };
}

describe('el cambio de costo de una receta', () => {
  it('una receta nueva no tiene un antes', async () => {
    const { base, harina } = await receta();
    const id = await guardar({ ...base, renglones: [{ insumo_id: harina.id, cantidad: 100 }] });
    expect((await cambioDe(id)).cambio_de_costo_porcentaje).toBeNull();
  });

  it('anota cuanto subio o bajo, y guardarla igual lo vuelve a cero', async () => {
    const { base, harina } = await receta();
    const renglones = (cantidad: number) => [{ insumo_id: harina.id, cantidad }];
    const id = await guardar({ ...base, renglones: renglones(100) });
    await guardar({ ...base, renglones: renglones(160) });
    const subio = await cambioDe(id);
    expect(Number(subio.cambio_de_costo_porcentaje)).toBe(60);
    expect(subio.fecha_del_cambio_de_costo).not.toBeNull();
    await guardar({ ...base, rinde: 8, renglones: renglones(160) });
    expect(Number((await cambioDe(id)).cambio_de_costo_porcentaje)).toBe(-50);
    await guardar({ ...base, rinde: 8, renglones: renglones(160) });
    expect(Number((await cambioDe(id)).cambio_de_costo_porcentaje)).toBe(0);
  });

  it('nadie lo escribe a mano, ni el admin', async () => {
    const { base, harina } = await receta();
    const id = await guardar({ ...base, renglones: [{ insumo_id: harina.id, cantidad: 100 }] });
    const { error } = await (
      await clienteComo('admin')
    )
      .from('recetas')
      .update({ cambio_de_costo_porcentaje: 99 })
      .eq('id', id);
    expect(error).not.toBeNull();
  });

  it('caja no lo lee', async () => {
    const { base, harina } = await receta();
    const id = await guardar({ ...base, renglones: [{ insumo_id: harina.id, cantidad: 100 }] });
    const { data } = await (
      await clienteComo('caja')
    )
      .from('recetas')
      .select('cambio_de_costo_porcentaje')
      .eq('id', id);
    expect(data ?? []).toEqual([]);
  });
});
