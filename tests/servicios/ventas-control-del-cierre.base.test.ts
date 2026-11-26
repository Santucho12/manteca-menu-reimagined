import { afterAll, describe, expect, it } from 'vitest';
import {
  cambiarControlDeCanal,
  crearCanal,
  MENSAJES_DE_VENTAS,
} from '../../src/lib/ventas/escritura';
import { canalesDeVenta } from '../../src/lib/ventas/consultas';
import { clienteSecretoDePruebas } from '../clientes';
import { clienteComo } from '../sesiones';
import { idDeCanal } from '../ventas-de-prueba';

// Revisión del módulo Ventas (Santiago, 2026-11-26, pedido 126): el admin elige qué tipos de venta
// se controlan en el cierre.
const creados: string[] = [];
afterAll(async () => {
  await clienteSecretoDePruebas().from('canales_de_venta').delete().in('id', creados);
});

async function canalNuevo() {
  const admin = await clienteComo('admin');
  const nombre = `Control ${Date.now()}`;
  expect((await crearCanal(admin, { nombre })).ok).toBe(true);
  const id = (await canalesDeVenta(admin)).find((c) => c.nombre === nombre)!.id;
  creados.push(id);
  return id;
}

describe('cambiarControlDeCanal', () => {
  it('el admin lo apaga y lo prende, y la lista lo dice', async () => {
    const admin = await clienteComo('admin');
    const id = await canalNuevo();
    const dice = async () => (await canalesDeVenta(admin)).find((c) => c.id === id)?.seControla;
    expect(await dice()).toBe(true);
    expect((await cambiarControlDeCanal(admin, id, false)).ok).toBe(true);
    expect(await dice()).toBe(false);
    expect((await cambiarControlDeCanal(admin, id, true)).ok).toBe(true);
    expect(await dice()).toBe(true);
  });

  it('Local, el del mostrador, no se controla', async () => {
    const admin = await clienteComo('admin');
    const local = await idDeCanal('Local');
    const resultado = await cambiarControlDeCanal(admin, local, true);
    expect(resultado).toEqual({ ok: false, mensaje: MENSAJES_DE_VENTAS.canalDelSistema });
  });

  it('Caja no puede cambiarlo', async () => {
    const id = await canalNuevo();
    const caja = await clienteComo('caja');
    expect((await cambiarControlDeCanal(caja, id, false)).ok).toBe(false);
    const admin = await clienteComo('admin');
    expect((await canalesDeVenta(admin)).find((c) => c.id === id)?.seControla).toBe(true);
  });
});
