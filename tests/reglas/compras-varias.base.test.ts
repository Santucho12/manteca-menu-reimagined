import { afterAll, describe, expect, it } from 'vitest';
import { diaEnArgentina } from '../../src/lib/fechas';
import { sumarDias } from '../../src/lib/reportes/periodos';
import type { Json } from '../../src/lib/supabase/tipos';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import type { RolDePrueba } from '../cuentas';
import { clienteComo } from '../sesiones';

// Compras vuelve a ser una sección (Santiago, 2026-11-30, pedido 199): una carga con uno o más
// proveedores deja una compra por proveedor, todas o ninguna.
const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar(), 120_000);

const HOY = diaEnArgentina(new Date());
const PAGADA = { tipo: 'pagada', medio: 'transferencia', fecha: HOY };
const POR_PAGAR = { tipo: 'por_pagar', vencimiento: sumarDias(HOY, 10) };

async function unaCompra(pago: object, precio = 100_000) {
  const proveedor = await siembra.proveedor();
  const forma = await siembra.forma(proveedor.id);
  return {
    proveedor_id: proveedor.id,
    fecha: HOY,
    factura: '',
    otros_cargos_centavos: 0,
    renglones: [{ forma_de_compra_id: forma.id, cantidad: 2, precio_unitario_centavos: precio }],
    pago,
    clave: unaClave(),
  };
}

const cargar = async (compras: object[], rol: RolDePrueba = 'admin') =>
  (await clienteComo(rol)).rpc('compras_cargar_varias', { datos: { compras } as Json });

const leer = async (tabla: 'compras' | 'renglones_de_compra', columna: string, valor: string) =>
  ((await clienteSecretoDePruebas().from(tabla).select('*').eq(columna, valor)).data ??
    []) as Record<string, unknown>[];

describe('cargar compras de uno o más proveedores', () => {
  it('deja una compra por proveedor, cada una con su pago', async () => {
    const pagada = await unaCompra(PAGADA);
    const porPagar = await unaCompra(POR_PAGAR);
    const { data: ids, error } = await cargar([pagada, porPagar]);
    expect(error).toBeNull();
    expect(ids).toHaveLength(2);
    const [primera] = await leer('compras', 'id', ids![0]!);
    const [segunda] = await leer('compras', 'id', ids![1]!);
    expect(primera).toMatchObject({ proveedor_id: pagada.proveedor_id, total_centavos: 200_000 });
    expect(primera!.gasto_id).not.toBeNull();
    expect(segunda).toMatchObject({ proveedor_id: porPagar.proveedor_id, gasto_id: null });
    expect(segunda!.por_pagar_id).not.toBeNull();
  });

  it('lo cargado queda como lo pedido: editarlo a menos avisa que llegó incompleto', async () => {
    const { data: ids } = await cargar([await unaCompra(PAGADA)]);
    const renglones = await leer('renglones_de_compra', 'compra_id', ids![0]!);
    expect(renglones).toMatchObject([{ cantidad: 2, cantidad_pedida: 2 }]);
  });

  it('con la misma clave no duplica', async () => {
    const compra = await unaCompra(PAGADA);
    const { data: antes } = await cargar([compra]);
    const { data: despues } = await cargar([compra]);
    expect(despues).toEqual(antes);
    expect(await leer('compras', 'clave', compra.clave)).toHaveLength(1);
  });

  it('si una falla, no queda ninguna', async () => {
    const buena = await unaCompra(PAGADA);
    const deCero = await unaCompra(PAGADA, 0);
    const { error } = await cargar([buena, deCero]);
    expect(error?.code).toBe('PU305');
    expect(await leer('compras', 'clave', buena.clave)).toHaveLength(0);
  });

  it('sin compras no hay nada que cargar, y la caja no puede', async () => {
    expect((await cargar([])).error?.code).toBe('PU317');
    const { error } = await cargar([await unaCompra(PAGADA)], 'caja');
    expect(error).not.toBeNull();
  });
});
