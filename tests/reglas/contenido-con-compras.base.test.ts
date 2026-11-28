import { afterAll, describe, expect, it } from 'vitest';
import { diaEnArgentina } from '../../src/lib/fechas';
import { editarFormaDeCompra } from '../../src/lib/materia-prima/escritura';
import type { Json } from '../../src/lib/supabase/tipos';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import { filaDe } from '../materia-prima-de-prueba';
import { clienteComo } from '../sesiones';

// Hallazgo 30 de la verificación de Costos (pedido 147): la compra se lee con el contenido de
// su forma, así que cambiarlo reescribiría lo que costó lo ya comprado.
const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar());

const HOY = diaEnArgentina(new Date());

async function formaConCompra() {
  const proveedor = await siembra.proveedor();
  const forma = await siembra.forma(proveedor.id);
  const { error } = await (
    await clienteComo('admin')
  ).rpc('compras_recibir', {
    datos: {
      proveedor_id: proveedor.id,
      fecha: HOY,
      renglones: [
        { forma_de_compra_id: forma.id, cantidad: 2, precio_unitario_centavos: 1_800_000 },
      ],
      pago: { tipo: 'pagada', medio: 'transferencia', fecha: HOY },
      clave: unaClave(),
    } as Json,
  });
  expect(error).toBeNull();
  return forma;
}

async function costoDe(insumoId: string) {
  const { data } = await (await clienteComo('admin')).rpc('costo_de_insumos');
  return (data ?? []).find((fila) => fila.insumo_id === insumoId)?.costo_por_unidad;
}

describe('el contenido de una forma de compra que ya tiene compras', () => {
  it('no se cambia, y el costo del insumo sigue siendo lo que se pagó por gramo', async () => {
    const forma = await formaConCompra();
    const cambio = await editarFormaDeCompra(await clienteComo('admin'), forma.id, {
      comoSeCompra: 'Bolsa de 50 kg',
      contenido: '50.000',
    });
    expect(cambio).toEqual({
      ok: false,
      mensaje: 'Esa forma ya tiene compras: para otro tamaño, agregá una forma nueva.',
    });
    expect(await filaDe('formas_de_compra', forma.id)).toMatchObject({ contenido: 25000 });
    // $18.000 la bolsa de 25 kg: 72 centavos el gramo.
    expect(Number(await costoDe(forma.insumoId))).toBe(72);
  });

  it('se le puede cambiar el nombre', async () => {
    const forma = await formaConCompra();
    const cambio = await editarFormaDeCompra(await clienteComo('admin'), forma.id, {
      comoSeCompra: 'Bolsa grande',
      contenido: '25.000',
    });
    expect(cambio.ok).toBe(true);
    expect(await filaDe('formas_de_compra', forma.id)).toMatchObject({
      como_se_compra: 'Bolsa grande',
    });
  });

  it('sin compras, el contenido se sigue corrigiendo', async () => {
    const forma = await siembra.forma(null);
    const cambio = await editarFormaDeCompra(await clienteComo('admin'), forma.id, {
      comoSeCompra: 'Bolsa de 50 kg',
      contenido: '50.000',
    });
    expect(cambio.ok).toBe(true);
    expect(await filaDe('formas_de_compra', forma.id)).toMatchObject({ contenido: 50000 });
  });
});
