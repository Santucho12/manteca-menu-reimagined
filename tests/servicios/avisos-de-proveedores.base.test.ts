import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { diaEnArgentina } from '../../src/lib/fechas';
import { casosDeProveedores } from '../../src/lib/inicio/casosDeProveedores';
import { datosDelInicio, pagosDelInicio } from '../../src/lib/inicio/consultas';
import { leerProveedoresParaAvisar } from '../../src/lib/inicio/lecturasDeProveedores';
import { sumarDias } from '../../src/lib/reportes/periodos';
import type { Json } from '../../src/lib/supabase/tipos';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import { idDeCategoria, sembrarGasto, sembrarPorPagar } from '../gastos-de-prueba';
import { numerosDelMenu } from '../numeros-del-menu';
import { clienteComo } from '../sesiones';

// Pedido 125: lo que Inicio y la barra leen de la base para avisar de Proveedores, con RLS.
const siembra = new SiembraDeCompras();
afterAll(() => siembra.borrar(), 120_000);

const HOY = diaEnArgentina(new Date());

async function gastar(proveedorId: string, pesos: number, hace = 0, categoria = 'Alquiler') {
  const { id } = await sembrarGasto({
    proveedorId,
    montoCentavos: pesos * 100,
    fecha: sumarDias(HOY, -hace),
    categoria,
  });
  siembra.gastos.push(id);
  return id;
}

async function rpc(funcion: 'compras_pedir' | 'compras_recibir', datos: object) {
  const admin = await clienteComo('admin');
  const { data, error } = await admin.rpc(funcion, { datos: datos as Json });
  if (error) throw new Error(`${funcion}: ${error.message}`);
  return data!;
}

/** Un pedido de 5 del que llegan 3, recibido hoy y queda por pagar. */
async function pedidoIncompleto(proveedorId: string, formaId: string) {
  const renglon = { forma_de_compra_id: formaId };
  const base = { proveedor_id: proveedorId, clave: unaClave() };
  const pedido = await rpc('compras_pedir', { ...base, renglones: [{ ...renglon, cantidad: 5 }] });
  await rpc('compras_recibir', {
    ...base,
    clave: unaClave(),
    compra_id: pedido,
    fecha: HOY,
    renglones: [{ ...renglon, cantidad: 3, precio_unitario_centavos: 700_000 }],
    pago: { tipo: 'por_pagar', vencimiento: sumarDias(HOY, 20) },
  });
  return pedido;
}

async function deber(proveedorId: string, hace: number) {
  const categoriaId = await idDeCategoria('Mercadería');
  const semilla = { categoriaId, proveedorId, montoCentavos: 123_400 };
  const { id } = await sembrarPorPagar({ ...semilla, vencimiento: sumarDias(HOY, -hace) });
  siembra.porPagar.push(id);
  return id;
}

async function sembrarCasos() {
  const proveedor = await siembra.proveedor();
  const forma = await siembra.forma(proveedor.id);
  for (const [i, hace] of [60, 45, 30, 20].entries()) await gastar(proveedor.id, 1_000 + i, hace);
  const raro = await gastar(proveedor.id, 9_000);
  await gastar(proveedor.id, 777, 1);
  const doble = await gastar(proveedor.id, 777);
  const sinDetalle = await gastar(proveedor.id, 555, 2, 'Mercadería');
  const deuda = await deber(proveedor.id, 3);
  const incompleto = await pedidoIncompleto(proveedor.id, forma.id);
  return { id: proveedor.id, raro, doble, sinDetalle, deuda, incompleto };
}

let s: Awaited<ReturnType<typeof sembrarCasos>>;
beforeAll(async () => {
  s = await sembrarCasos();
}, 120_000);

describe('leerProveedoresParaAvisar', () => {
  it('con lo leido salen los cinco avisos de lo sembrado', async () => {
    const datos = await leerProveedoresParaAvisar(await clienteComo('admin'), HOY);
    const casos = casosDeProveedores(datos, HOY);
    const deEste = <T extends { proveedorId: string }>(lista: T[]) =>
      lista.filter((c) => c.proveedorId === s.id);
    expect(deEste(casos.dobles)).toMatchObject([{ id: s.doble, diasEntre: 1 }]);
    expect(deEste(casos.raros)).toMatchObject([{ id: s.raro }]);
    expect(deEste(casos.deudas)).toMatchObject([{ montoCentavos: 123_400, dias: 3 }]);
    expect(deEste(casos.sinDetalle)).toMatchObject([{ cuantos: 1, ids: [s.sinDetalle] }]);
    expect(deEste(casos.faltantes)).toMatchObject([{ compraId: s.incompleto }]);
    expect(deEste(casos.faltantes)[0]!.faltaron[0]).toMatch(/^2 × Insumo/);
  });

  // Pedido 243: ya no hay nada para reclamar.
  it('un pedido incompleto deja de avisar cuando el proveedor da la nota de crédito', async () => {
    const faltantesDe = async (compra: string) => {
      const datos = await leerProveedoresParaAvisar(await clienteComo('admin'), HOY);
      return casosDeProveedores(datos, HOY).faltantes.filter((f) => f.compraId === compra);
    };
    const forma = await siembra.forma(s.id);
    const compra = await pedidoIncompleto(s.id, forma.id);
    expect(await faltantesDe(compra)).toHaveLength(1);
    const { id } = await sembrarGasto({ proveedorId: s.id, categoria: 'Mercadería', fecha: HOY });
    siembra.gastos.push(id);
    const { error } = await clienteSecretoDePruebas()
      .from('gastos')
      .update({ es_nota_de_credito: true, nota_de_la_compra: compra, monto_centavos: -1_400_000 })
      .eq('id', id);
    expect(error).toBeNull();
    expect(await faltantesDe(compra)).toEqual([]);
  });

  it('caja no lee nada', async () => {
    expect(await leerProveedoresParaAvisar(await clienteComo('caja'), HOY)).toEqual({
      gastos: [],
      conQueComprar: [],
      vencidas: [],
      recibidos: [],
      teDeben: [],
    });
  });
});

describe('en Inicio y en la barra', () => {
  it('salen en Para atender y suman en Proveedores', async () => {
    const cliente = await clienteComo('admin');
    const { avisos } = await datosDelInicio(cliente, HOY);
    // Sin el aviso de pagos sin lo que vino (pedido 199): quedan cuatro de lo sembrado.
    expect(avisos.filter((a) => a.seccion === 'proveedores').length).toBeGreaterThanOrEqual(4);
    expect((await numerosDelMenu('admin')).proveedores).toBeGreaterThanOrEqual(4);
  });

  // Santiago, 2026-11-30 (pedido 202): la deuda vencida aparece en los dos avisos.
  it('el aviso de pagos también cuenta la deuda vencida del proveedor', async () => {
    const antes = await pagosDelInicio(await clienteComo('admin'), HOY);
    await deber(s.id, 5);
    const despues = await pagosDelInicio(await clienteComo('admin'), HOY);
    expect(despues.vencidos).toBe(antes.vencidos + 1);
  });
});
