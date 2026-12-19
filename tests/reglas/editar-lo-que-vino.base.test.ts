import { afterAll, describe, expect, it } from 'vitest';
import { diaEnArgentina } from '../../src/lib/fechas';
import { leerProveedoresParaAvisar } from '../../src/lib/inicio/lecturasDeProveedores';
import { sumarDias } from '../../src/lib/reportes/periodos';
import type { Json } from '../../src/lib/supabase/tipos';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import type { RolDePrueba } from '../cuentas';
import { idDeCategoria, pagarComoAdmin } from '../gastos-de-prueba';
import { clienteComo } from '../sesiones';

// Editar lo que vino (Santiago, 2026-11-30, pedido 190): por pagar, lo que se debe sigue a lo que
// vino; ya pagada, lo pagado no cambia solo y la diferencia se nombra.

const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar(), 120_000);

const HOY = diaEnArgentina(new Date());
const VENCE = sumarDias(HOY, 7);
const PAGADA = { tipo: 'pagada', medio: 'transferencia', fecha: HOY };
const POR_PAGAR = { tipo: 'por_pagar', vencimiento: VENCE };
const admin = () => clienteComo('admin');
// Pedido 197: lo que te deben avisa en Inicio hasta que se cierra.
const teDeben = async () =>
  (await leerProveedoresParaAvisar(await admin(), HOY)).teDeben.map((c) => c.compraId);

type Fila = Record<string, unknown>;
const leer = async (tabla: 'compras' | 'gastos' | 'gastos_por_pagar', id: unknown) => {
  const filas = clienteSecretoDePruebas().from(tabla).select('*');
  return (await filas.eq('id', id as string).single()).data as Fila;
};

let proveedor = '';
let forma = { id: '', insumoId: '' };

async function preparar() {
  proveedor = (await siembra.proveedor()).id;
  forma = await siembra.forma(proveedor);
}

const renglon = (cantidad: number, precio = 9_000, formaId = forma.id) => ({
  forma_de_compra_id: formaId,
  cantidad,
  precio_unitario_centavos: precio,
});

async function cargar(pago: Json, cantidad = 1): Promise<Fila> {
  const datos = { proveedor_id: proveedor, fecha: HOY, clave: unaClave(), pago };
  const { data, error } = await (
    await admin()
  ).rpc('compras_recibir', { datos: { ...datos, renglones: [renglon(cantidad)] } });
  if (error) throw new Error(`No pude cargar la compra: ${error.message}`);
  return leer('compras', data);
}

type Diferencia = { como?: string; vencimiento?: string };

async function editar(compra: unknown, renglones: object[], diferencia: Diferencia = {}) {
  return editarComo('admin', compra, renglones, diferencia);
}

async function editarComo(
  rol: RolDePrueba,
  compra: unknown,
  renglones: object[],
  diferencia: Diferencia = {},
  clave = unaClave(),
) {
  const datos = { compra_id: compra, clave, renglones, otros_cargos_centavos: 0, diferencia };
  const respuesta = await (
    await clienteComo(rol)
  ).rpc('compras_editar' as never, { datos } as never);
  return respuesta as unknown as { data: string | null; error: { code?: string } | null };
}

const diferenciasDe = async (gasto: unknown) => {
  const filas = clienteSecretoDePruebas().from('gastos_por_pagar').select('*');
  const de = filas.eq('diferencia_de' as never, gasto as never);
  return ((await de.order('fecha_creacion')).data ?? []) as Fila[];
};

describe('por pagar y vino menos: nota de crédito (pedido 229)', () => {
  const notasDe = async (compra: unknown) => {
    const notas = clienteSecretoDePruebas().from('gastos').select('monto_centavos, anulado');
    return (await notas.eq('nota_de_la_compra' as never, compra as never)).data as Fila[];
  };

  it('lo que se debe queda como estaba y la diferencia queda a favor', async () => {
    await preparar();
    const antes = await cargar(POR_PAGAR, 2);
    const { data: nueva, error } = await editar(antes.id, [renglon(1)], {
      como: 'nota_de_credito',
    });
    expect(error).toBeNull();
    expect(await leer('gastos_por_pagar', antes.por_pagar_id)).toMatchObject({
      monto_centavos: 18_000,
    });
    expect(await leer('compras', nueva)).toMatchObject({
      total_centavos: 9_000,
      diferencia: 'nota_de_credito',
    });
    expect(await notasDe(nueva)).toEqual([{ monto_centavos: -9_000, anulado: false }]);
  });

  it('pagando solo lo que vino, lo que se debe baja y no hay nota (pedido 230)', async () => {
    await preparar();
    const antes = await cargar(POR_PAGAR, 2);
    const { data: nueva } = await editar(antes.id, [renglon(1)], { como: 'pago_menos' });
    expect((await leer('gastos_por_pagar', antes.por_pagar_id)).monto_centavos).toBe(9_000);
    expect(await notasDe(nueva)).toEqual([]);
  });

  it('sin decir qué pasó no se guarda', async () => {
    await preparar();
    const antes = await cargar(POR_PAGAR, 2);
    expect((await editar(antes.id, [renglon(1)])).error?.code).toBe('PU313');
  });

  it('al volver a editar, la nota se vuelve a calcular', async () => {
    await preparar();
    const antes = await cargar(POR_PAGAR, 3);
    const { data: una } = await editar(antes.id, [renglon(1)], { como: 'nota_de_credito' });
    const { data: otra } = await editar(una, [renglon(2)], { como: 'nota_de_credito' });
    expect(await notasDe(una)).toEqual([{ monto_centavos: -18_000, anulado: true }]);
    expect(await notasDe(otra)).toEqual([{ monto_centavos: -9_000, anulado: false }]);
    expect(await leer('gastos_por_pagar', antes.por_pagar_id)).toMatchObject({
      monto_centavos: 27_000,
    });
  });
});

describe('por pagar', () => {
  it('lo que se debe pasa a ser lo que vino, y la versión anterior queda anulada', async () => {
    await preparar();
    const antes = await cargar(POR_PAGAR);
    const { data: nueva, error } = await editar(antes.id, [renglon(2)]);
    expect(error).toBeNull();
    expect(await leer('gastos_por_pagar', antes.por_pagar_id)).toMatchObject({
      monto_centavos: 18_000,
      compra_id: nueva,
    });
    expect(await leer('compras', antes.id)).toMatchObject({
      anulado: true,
      motivo_anulacion: 'Se corrigió lo que vino',
    });
    expect(await leer('compras', nueva)).toMatchObject({
      total_centavos: 18_000,
      fecha: HOY,
      fecha_creacion: antes.fecha_creacion,
      por_pagar_id: antes.por_pagar_id,
    });
  });

  it('el costo del insumo sale de lo corregido', async () => {
    await preparar();
    const antes = await cargar(POR_PAGAR);
    await editar(antes.id, [renglon(1, 12_000)]);
    const { data } = await (await admin()).rpc('costo_de_insumos');
    const costo = (data ?? []).find((fila) => fila.insumo_id === forma.insumoId);
    expect(Number(costo?.costo_por_unidad)).toBeCloseTo(12_000 / 25_000, 6);
  });

  it('un artículo pedido que se saca queda en cero, con lo que se pidió', async () => {
    await preparar();
    const otra = await siembra.forma(proveedor);
    const pedido = [
      { forma_de_compra_id: forma.id, cantidad: 2 },
      { forma_de_compra_id: otra.id, cantidad: 1 },
    ];
    const { data: compra } = await (
      await admin()
    ).rpc('compras_pedir', {
      datos: { proveedor_id: proveedor, clave: unaClave(), renglones: pedido },
    });
    const llego = [renglon(2), renglon(1, 500, otra.id)];
    const datos = { compra_id: compra, proveedor_id: proveedor, fecha: HOY, pago: POR_PAGAR };
    await (
      await admin()
    ).rpc('compras_recibir', { datos: { ...datos, clave: unaClave(), renglones: llego } });
    const { data: nueva } = await editar(compra, [renglon(2)], { como: 'nota_de_credito' });
    const { data: renglones } = await clienteSecretoDePruebas()
      .from('renglones_de_compra')
      .select('forma_de_compra_id, cantidad, cantidad_pedida')
      .eq('compra_id', nueva!);
    expect(renglones).toEqual(
      expect.arrayContaining([
        { forma_de_compra_id: forma.id, cantidad: 2, cantidad_pedida: 2 },
        { forma_de_compra_id: otra.id, cantidad: 0, cantidad_pedida: 1 },
      ]),
    );
  });
});

describe('ya pagada y vino de menos', () => {
  it('sin decir qué pasó con la diferencia no se guarda', async () => {
    await preparar();
    const antes = await cargar(PAGADA, 2);
    expect((await editar(antes.id, [renglon(1)])).error?.code).toBe('PU313');
    expect((await leer('compras', antes.id)).anulado).toBe(false);
  });

  it('«Me lo deben» deja lo pagado; cuando lo traen, se suma y se cierra', async () => {
    await preparar();
    const antes = await cargar(PAGADA, 2);
    const { data: nueva } = await editar(antes.id, [renglon(1)], { como: 'a_favor' });
    expect(await leer('gastos', antes.gasto_id)).toMatchObject({
      monto_centavos: 18_000,
      compra_id: nueva,
    });
    expect(await leer('compras', nueva)).toMatchObject({
      total_centavos: 9_000,
      diferencia: 'a_favor',
    });
    expect(await teDeben()).toContain(nueva);
    const { data: cerrada } = await editar(nueva, [renglon(2)]);
    expect((await leer('compras', cerrada)).diferencia).toBeNull();
    expect(await teDeben()).not.toContain(cerrada);
  });

  it('«Me devolvieron la plata» baja lo pagado a lo que vino', async () => {
    await preparar();
    const antes = await cargar(PAGADA, 2);
    expect((await editar(antes.id, [renglon(1)], { como: 'devuelta' })).error).toBeNull();
    expect((await leer('gastos', antes.gasto_id)).monto_centavos).toBe(9_000);
  });
});

describe('ya pagada y vino de más', () => {
  it('«Lo pago después» deja por pagar la diferencia, a ese proveedor', async () => {
    await preparar();
    const antes = await cargar(PAGADA);
    const sinFecha = await editar(antes.id, [renglon(2)], { como: 'por_pagar' });
    expect(sinFecha.error?.code).toBe('PU315');
    await editar(antes.id, [renglon(2)], { como: 'por_pagar', vencimiento: VENCE });
    expect(await diferenciasDe(antes.gasto_id)).toEqual([
      expect.objectContaining({
        monto_centavos: 9_000,
        proveedor_id: proveedor,
        vencimiento: VENCE,
        compra_id: null,
        anulado: false,
      }),
    ]);
    expect((await leer('gastos', antes.gasto_id)).monto_centavos).toBe(9_000);
  });

  it('volver a editar vuelve a calcular lo que quedó por pagar aparte', async () => {
    await preparar();
    const antes = await cargar(PAGADA);
    const aparte = { como: 'por_pagar', vencimiento: VENCE };
    const { data: nueva } = await editar(antes.id, [renglon(2)], aparte);
    await editar(nueva, [renglon(3)], aparte);
    const diferencias = await diferenciasDe(antes.gasto_id);
    expect(diferencias.map((d) => [d.monto_centavos, d.anulado])).toEqual([
      [9_000, true],
      [18_000, false],
    ]);
  });

  it('«Ya se lo pagué» sube el pago y lo por pagar que pagó', async () => {
    await preparar();
    const antes = await cargar(POR_PAGAR);
    const mercaderia = await idDeCategoria('Mercadería');
    const pago = await pagarComoAdmin(antes.por_pagar_id as string, {
      fecha: HOY,
      montoCentavos: 9_000,
      categoriaId: mercaderia,
    });
    siembra.gastos.push(pago.data!.id);
    expect((await editar(antes.id, [renglon(2)], { como: 'pagada' })).error).toBeNull();
    expect((await leer('gastos', pago.data!.id)).monto_centavos).toBe(18_000);
    expect((await leer('gastos_por_pagar', antes.por_pagar_id)).monto_centavos).toBe(18_000);
  });

  it('al pago de lo que quedó por pagar aparte no se le agrega lo que vino', async () => {
    await preparar();
    const antes = await cargar(PAGADA);
    await editar(antes.id, [renglon(2)], { como: 'por_pagar', vencimiento: VENCE });
    const [aparte] = await diferenciasDe(antes.gasto_id);
    const pago = await pagarComoAdmin(aparte!.id as string, {
      fecha: HOY,
      montoCentavos: 9_000,
      categoriaId: await idDeCategoria('Mercadería'),
    });
    siembra.gastos.push(pago.data!.id);
    const datos = { gasto_id: pago.data!.id, proveedor_id: proveedor, clave: unaClave() };
    const { error } = await (
      await admin()
    ).rpc('compras_desde_gasto', { datos: { ...datos, renglones: [renglon(1)] } });
    expect(error?.code).toBe('PU312');
  });
});

describe('lo que pagó la caja', () => {
  it('no se corrige desde acá: sí se puede decir que lo deben', async () => {
    await preparar();
    const mercaderia = await idDeCategoria('Mercadería');
    const { id: gasto } = await siembra.gastoDeCaja(18_000, HOY, mercaderia);
    const datos = { gasto_id: gasto, proveedor_id: proveedor, clave: unaClave() };
    const { data: compra } = await (
      await admin()
    ).rpc('compras_desde_gasto', { datos: { ...datos, renglones: [renglon(2)] } });
    expect((await editar(compra, [renglon(1)], { como: 'devuelta' })).error?.code).toBe('PU314');
    expect((await editar(compra, [renglon(1)], { como: 'a_favor' })).error).toBeNull();
    expect((await leer('gastos', gasto)).monto_centavos).toBe(18_000);
  });
});

describe('quién y cuántas veces', () => {
  // Desde el pedido 231 el encargado tambien edita lo que vino.
  it('el encargado la edita, y la misma edición mandada dos veces no la duplica', async () => {
    await preparar();
    const antes = await cargar(POR_PAGAR);
    const clave = unaClave();
    const primera = await editarComo('encargado', antes.id, [renglon(2)], {}, clave);
    const segunda = await editarComo('encargado', antes.id, [renglon(2)], {}, clave);
    expect(primera.error).toBeNull();
    expect(primera.data).not.toBeNull();
    expect(segunda.data).toBe(primera.data);
  });

  it.each(['caja', 'invitado', 'desactivado', 'adminOtroLocal'] as const)(
    '%s no la edita',
    async (rol) => {
      await preparar();
      const antes = await cargar(POR_PAGAR);
      const { error } = await editarComo(rol, antes.id, [renglon(2)]);
      expect(error?.code).toMatch(/^PU30[08]$/);
      expect((await leer('compras', antes.id)).anulado).toBe(false);
    },
  );
});
