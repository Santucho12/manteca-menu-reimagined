import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { clienteSecretoDePruebas } from '../clientes';
import { sembrarUnidades } from '../costos-de-prueba';
import { sembrarCategoria, type CategoriaSembrada } from '../menu-de-prueba';
import { clienteComo } from '../sesiones';
import { borrarVentas, sembrarCanal, ventaDe } from '../ventas-de-prueba';
import { comoEstaba, editarEnLaBase } from '../ventas-para-editar';

// Puntos 3 y 8 de la revisión general (pedido 239): el costo de lo surtido, el tipo de venta que se
// desactivó y los descuentos con decimales.
const ventas: string[] = [];
const canales: string[] = [];
let facturas: CategoriaSembrada;

// Una sola forma, la Unidad, a $3.395: el descuento cae en centavos.
beforeAll(async () => {
  facturas = await sembrarCategoria({ presentaciones: ['Unidad'], compartidos: [339_500] });
  await sembrarUnidades(facturas, 0, 1);
}, 30_000);

afterAll(() => borrarVentas(ventas, { canales, categoriasDelMenu: [facturas.id] }), 30_000);

const surtida = () => ({
  surtida: true,
  presentacion_id: facturas.presentaciones[0]!.id,
  cantidad: 1,
  precio_centavos: 339_500,
});

async function intentar(total: number, resto: object = {}) {
  const datos = {
    clave: crypto.randomUUID(),
    renglones: [surtida()],
    pagos: [{ medio: 'efectivo', monto_centavos: total }],
    ...resto,
  };
  const { data, error } = await (
    await clienteComo('caja')
  ).rpc('ventas_guardar_mostrador', { datos: datos as never });
  const id = (data as { id: string } | null)?.id ?? null;
  if (id) ventas.push(id);
  return { id, codigo: error?.code ?? null };
}

async function vender(total: number, resto: object = {}): Promise<string> {
  const { id, codigo } = await intentar(total, resto);
  if (!id) throw new Error(`No se guardó: ${codigo}`);
  return id;
}

describe('editar una venta con facturas surtidas', () => {
  it('conserva el costo que guardó al cobrarse', async () => {
    const venta = await vender(339_500);
    await clienteSecretoDePruebas()
      .from('renglones_de_venta')
      .update({ costo_unitario_centavos: 123_456 })
      .eq('venta_id', venta);
    expect(await editarEnLaBase(venta, await comoEstaba(venta), 339_500)).toBeNull();
    expect((await ventaDe(venta)).renglones[0]!.costo_unitario_centavos).toBe(123_456);
  });
});

describe('una venta con un tipo de venta que se desactivó', () => {
  async function conTipoDesactivado() {
    const canal = await sembrarCanal();
    canales.push(canal.id);
    const venta = await vender(339_500, { canal_id: canal.id });
    await clienteSecretoDePruebas()
      .from('canales_de_venta')
      .update({ activo: false })
      .eq('id', canal.id);
    return { venta, canal: canal.id };
  }

  it('se edita y lo conserva', async () => {
    const { venta, canal } = await conTipoDesactivado();
    const resto = { canal_id: canal };
    expect(await editarEnLaBase(venta, await comoEstaba(venta), 339_500, resto)).toBeNull();
    expect((await ventaDe(venta)).canal_id).toBe(canal);
  });

  it('en otra venta no se puede elegir', async () => {
    const { canal } = await conTipoDesactivado();
    const otra = await vender(339_500);
    const resto = { canal_id: canal };
    expect(await editarEnLaBase(otra, await comoEstaba(otra), 339_500, resto)).toBe('PV316');
    expect((await intentar(339_500, resto)).codigo).toBe('PV316');
  });
});

describe('el descuento', () => {
  const descuento = (tipo: string, valor: number) => ({
    descuento: { tipo, valor, motivo: 'Cliente de siempre' },
  });

  it('acepta un porcentaje con decimales', async () => {
    // 7,5 % de $3.395 son $254,625: se redondea a $254,63.
    const venta = await ventaDe(await vender(314_037, descuento('porcentaje', 7.5)));
    expect(venta).toMatchObject({ descuento_centavos: 25_463, descuento_porcentaje: 7.5 });
  });

  it('acepta centavos en el monto y en el total final', async () => {
    const monto = await ventaDe(await vender(330_260, descuento('monto', 92.4)));
    expect(monto).toMatchObject({ descuento_centavos: 9_240, descuento_tipo: 'monto' });
    const total = await ventaDe(await vender(330_050, descuento('total', 3300.5)));
    expect(total).toMatchObject({ descuento_centavos: 9_450, descuento_tipo: 'total' });
  });

  it('no acepta más de dos decimales, más de 100 % ni llevarse todo', async () => {
    expect((await intentar(300_000, descuento('porcentaje', 7.555))).codigo).toBe('PV320');
    expect((await intentar(300_000, descuento('porcentaje', 120))).codigo).toBe('PV320');
    expect((await intentar(300_000, descuento('porcentaje', 100))).codigo).toBe('PV320');
  });
});
