import { afterAll, describe, expect, it } from 'vitest';
import { clienteSecretoDePruebas } from '../clientes';
import { borrarGastos, sembrarPorPagar } from '../gastos-de-prueba';
import { clienteComo } from '../sesiones';

// Pedido 172: lo quitado con «No se paga» vuelve a por pagar, solo con su función y solo el admin.
const porPagar: string[] = [];
afterAll(async () => {
  await borrarGastos({ porPagar });
});

async function pendiente() {
  const { id } = await sembrarPorPagar({});
  porPagar.push(id);
  return id;
}

async function quitado() {
  const id = await pendiente();
  const quitar = await (
    await clienteComo('admin')
  )
    .from('gastos_por_pagar')
    .update({ anulado: true, motivo_anulacion: 'Por error' })
    .eq('id', id);
  expect(quitar.error).toBeNull();
  return id;
}

const volver = async (rol: 'admin' | 'caja' | 'invitado', id: string) =>
  (await clienteComo(rol)).rpc('gastos_volver_a_por_pagar', { el_por_pagar: id });

describe('volver a por pagar', () => {
  it('lo quitado vuelve a estar por pagar, sin motivo ni quién lo quitó', async () => {
    const id = await quitado();
    expect((await volver('admin', id)).error).toBeNull();
    const { data } = await clienteSecretoDePruebas()
      .from('gastos_por_pagar')
      .select('anulado, motivo_anulacion, anulado_por, fecha_anulacion')
      .eq('id', id)
      .single();
    expect(data).toEqual({
      anulado: false,
      motivo_anulacion: null,
      anulado_por: null,
      fecha_anulacion: null,
    });
  });

  it('lo que sigue por pagar no se vuelve: la base avisa que no está quitado', async () => {
    expect((await volver('admin', await pendiente())).error?.code).toBe('PG214');
  });

  it('caja e invitado reciben rechazo', async () => {
    const id = await quitado();
    for (const rol of ['caja', 'invitado'] as const) {
      expect((await volver(rol, id)).error?.code).toBe('42501');
    }
  });

  it('cambiar lo anulado a mano sigue rechazado: solo vuelve con la función', async () => {
    const id = await quitado();
    const cambio = await (
      await clienteComo('admin')
    )
      .from('gastos_por_pagar')
      .update({ anulado: false })
      .eq('id', id);
    expect(cambio.error?.code).toBe('PG204');
  });
});
