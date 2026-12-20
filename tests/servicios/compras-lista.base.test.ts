import { afterAll, describe, expect, it } from 'vitest';
import { listarCompras, resumenesDeCompras } from '../../src/lib/compras/consultas';
import { compraParaEditar } from '../../src/lib/compras/edicion';
import { editarLoQueVino } from '../../src/lib/compras/escritura';
import { diaEnArgentina } from '../../src/lib/fechas';
import { pagosPendientes } from '../../src/lib/gastos/pagos';
import { pagarDeuda } from '../../src/lib/proveedores/pagarDeuda';
import { sumarDias } from '../../src/lib/reportes/periodos';
import type { Json } from '../../src/lib/supabase/tipos';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import { idDeCategoria, pagarComoAdmin } from '../gastos-de-prueba';
import { clienteComo } from '../sesiones';

// La lista de Compras (Santiago, 2026-11-30, pedido 199): las del mes, por proveedor, con su pago.
const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar(), 120_000);

const HOY = diaEnArgentina(new Date());
const MES = HOY.slice(0, 7);
const PAGADA = { tipo: 'pagada', medio: 'transferencia', fecha: HOY };
const admin = () => clienteComo('admin');

async function cargarUna(pago: object) {
  const proveedor = await siembra.proveedor();
  const forma = await siembra.forma(proveedor.id);
  const renglones = [
    { forma_de_compra_id: forma.id, cantidad: 2, precio_unitario_centavos: 100_000 },
  ];
  const compra = { proveedor_id: proveedor.id, fecha: HOY, renglones, pago, clave: unaClave() };
  const datos = { compras: [compra] } as Json;
  const { data, error } = await (await admin()).rpc('compras_cargar_varias', { datos });
  if (error) throw new Error(error.message);
  return { proveedor, renglones, id: data![0]! };
}

const deEse = async (proveedorId: string) =>
  listarCompras(await admin(), { mes: MES, proveedorId });

describe('listarCompras', () => {
  it('trae las del mes de ese proveedor, con su pago', async () => {
    const { proveedor, id } = await cargarUna(PAGADA);
    expect(await deEse(proveedor.id)).toMatchObject([
      { id, proveedor: proveedor.nombre, total_centavos: 200_000, renglones: 1, pagada: true },
    ]);
  });

  it('lo por pagar dice cuándo vence, y queda pagada al pagarla desde Gastos', async () => {
    const vencimiento = sumarDias(HOY, 10);
    const { proveedor, id } = await cargarUna({ tipo: 'por_pagar', vencimiento });
    expect(await deEse(proveedor.id)).toMatchObject([{ id, pagada: false, vencimiento }]);
    const { data } = await clienteSecretoDePruebas()
      .from('compras')
      .select('por_pagar_id')
      .eq('id', id)
      .single();
    const categoriaId = await idDeCategoria('Mercadería');
    await pagarComoAdmin(data!.por_pagar_id!, { fecha: HOY, montoCentavos: 200_000, categoriaId });
    expect((await deEse(proveedor.id))[0]!.pagada).toBe(true);
  });

  it('una compra editada aparece una sola vez: la de ahora', async () => {
    const { proveedor, renglones, id } = await cargarUna(PAGADA);
    const edicion = { compra_id: id, renglones, otros_cargos_centavos: 0, clave: unaClave() };
    const { data: nueva } = await (await admin()).rpc('compras_editar', { datos: edicion as Json });
    expect((await deEse(proveedor.id)).map((c) => c.id)).toEqual([nueva]);
  });
});

// Santiago, 2026-12-20 (pedido 237): la lista dice lo que falta de una compra pagada en parte.
describe('listarCompras, lo que falta pagar', () => {
  const VENCE = sumarDias(HOY, 10);

  /** Paga esto de lo que se le debe al proveedor, como Pagar deuda. */
  async function pagar(proveedorId: string, montoCentavos: number) {
    const pendientes = await pagosPendientes(await admin());
    const ids = pendientes.filter((p) => p.proveedor_id === proveedorId).map((p) => p.id);
    const como = { medioDePago: 'transferencia' as const, fecha: HOY, clave: unaClave() };
    const hecho = await pagarDeuda(await admin(), {
      ...{ proveedorId, ids, montoCentavos, creditoCentavos: 0 },
      ...como,
    });
    if (!hecho.ok) throw new Error(hecho.mensaje);
  }

  it('pagada entera, no falta nada', async () => {
    const { proveedor } = await cargarUna(PAGADA);
    expect((await deEse(proveedor.id))[0]!.faltan).toEqual([]);
  });

  it('pagada en partes: lo que falta, con su vencimiento, hasta terminar de pagarla', async () => {
    const { proveedor, id } = await cargarUna({ tipo: 'por_pagar', vencimiento: VENCE });
    await pagar(proveedor.id, 50_000);
    expect(await deEse(proveedor.id)).toMatchObject([
      { id, pagada: true, faltan: [{ montoCentavos: 150_000, vencimiento: VENCE }] },
    ]);
    await pagar(proveedor.id, 100_000);
    expect((await deEse(proveedor.id))[0]!.faltan).toEqual([
      { montoCentavos: 50_000, vencimiento: VENCE },
    ]);
    await pagar(proveedor.id, 50_000);
    expect((await deEse(proveedor.id))[0]!.faltan).toEqual([]);
  });

  it('si vino de más y se paga después, falta lo de más', async () => {
    const { proveedor, id } = await cargarUna(PAGADA);
    const { inicial } = (await compraParaEditar(await admin(), id))!;
    const renglones = [{ ...inicial.renglones[0]!, cantidad: '3' }];
    const diferencia = { como: 'por_pagar' as const, vencimiento: VENCE };
    const corregida = await editarLoQueVino(
      await admin(),
      { ...inicial, renglones, diferencia },
      unaClave(),
    );
    if (!corregida.ok) throw new Error(corregida.mensaje);
    expect(await deEse(proveedor.id)).toMatchObject([
      { total_centavos: 300_000, faltan: [{ montoCentavos: 100_000, vencimiento: VENCE }] },
    ]);
  });
});

// Pedido 205: lo por pagar de una compra dice a quién y qué.
describe('resumenesDeCompras', () => {
  it('trae el proveedor, la factura y los artículos de cada compra', async () => {
    const { proveedor, id } = await cargarUna(PAGADA);
    const resumenes = await resumenesDeCompras(await admin(), [id]);
    expect(resumenes.get(id)).toMatchObject({ proveedor: proveedor.nombre, factura: null });
    expect(resumenes.get(id)!.insumos).toHaveLength(1);
    expect((await resumenesDeCompras(await admin(), [])).size).toBe(0);
  });
});
