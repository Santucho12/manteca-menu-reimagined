import { afterAll, describe, expect, it } from 'vitest';
import { borrarAnotados } from '../cierres-de-prueba';
import { clienteComo } from '../sesiones';

// Revisión del módulo Caja (Santiago, 2026-11-26, pedido 126): la pantalla ofrece «Anular» solo en lo
// que quien mira puede anular, así que la lista de lo anotado en el turno tiene que decirlo.

const movimientos: string[] = [];
afterAll(() => borrarAnotados(movimientos, []));

// Se anota en el turno de ahora: con la caja de hoy cerrada no hay nada que probar.
async function conLaCajaCerrada() {
  const admin = await clienteComo('admin');
  const { data } = await admin.rpc('caja_estado_del_turno', { momento: new Date().toISOString() });
  return data?.[0]?.motivo === 'cerrada';
}

async function anotar(rol: 'admin' | 'caja', detalle: string) {
  const cliente = await clienteComo(rol);
  const { data, error } = await cliente.rpc('caja_anotar_movimiento', {
    datos: { tipo: 'retiro', monto_centavos: 100, detalle },
  });
  if (error) throw new Error(error.message);
  movimientos.push(data);
  return data;
}

async function loQuePuedeAnular(rol: 'admin' | 'caja') {
  const { data, error } = await (await clienteComo(rol)).rpc('caja_movimientos_del_turno');
  expect(error).toBeNull();
  return new Map((data ?? []).map((m) => [m.id, m.puede_anular]));
}

describe('quién puede anular lo anotado en el turno', () => {
  it('Caja, solo lo suyo; el admin, todo', async (ctx) => {
    if (await conLaCajaCerrada()) ctx.skip();
    const delAdmin = await anotar('admin', 'Del admin');
    const deCaja = await anotar('caja', 'De caja');
    const vistoPorCaja = await loQuePuedeAnular('caja');
    expect([vistoPorCaja.get(delAdmin), vistoPorCaja.get(deCaja)]).toEqual([false, true]);
    const vistoPorElAdmin = await loQuePuedeAnular('admin');
    expect([vistoPorElAdmin.get(delAdmin), vistoPorElAdmin.get(deCaja)]).toEqual([true, true]);
  });
});
