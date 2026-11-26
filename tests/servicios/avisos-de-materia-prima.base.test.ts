import { afterAll, describe, expect, it } from 'vitest';
import { datosDelMarco } from '../../src/lib/acceso/servidor';
import { diaEnArgentina } from '../../src/lib/fechas';
import { casosDeMateriaPrima } from '../../src/lib/inicio/casosDeMateriaPrima';
import { datosDelInicio } from '../../src/lib/inicio/consultas';
import { leerMateriaPrima } from '../../src/lib/inicio/lecturasDeMateriaPrima';
import { listarInsumos } from '../../src/lib/materia-prima/consultas';
import { sumarDias } from '../../src/lib/reportes/periodos';
import { perfilPropio } from '../../src/lib/usuarios/consultas';
import type { Json } from '../../src/lib/supabase/tipos';
import { clienteSecretoDePruebas } from '../clientes';
import { SiembraDeCompras, unaClave } from '../compras-de-prueba';
import { SiembraDeCostos } from '../costos-de-prueba';
import { unirProveedor } from '../materia-prima-de-prueba';
import { clienteComo } from '../sesiones';

// Pedido 120: lo que Inicio lee de la base para avisar de Materia prima, con RLS.
const compras = new SiembraDeCompras();
const costos = new SiembraDeCostos();
afterAll(async () => {
  await costos.borrar();
  await compras.borrar();
}, 120_000);

const HOY = diaEnArgentina(new Date());

async function comoAdmin(
  funcion: 'compras_recibir' | 'compras_pedir' | 'recetas_guardar',
  datos: object,
) {
  const admin = await clienteComo('admin');
  const { error } = await admin.rpc(funcion, { datos: datos as Json });
  if (error) throw new Error(`${funcion}: ${error.message}`);
}

const comprar = (proveedorId: string, formaId: string, fecha: string, precio: number) =>
  comoAdmin('compras_recibir', {
    proveedor_id: proveedorId,
    fecha,
    renglones: [{ forma_de_compra_id: formaId, cantidad: 1, precio_unitario_centavos: precio }],
    pago: { tipo: 'pagada', medio: 'transferencia', fecha },
    clave: unaClave(),
  });

async function enUnaReceta(insumos: string[]) {
  const { producto } = await costos.menu();
  await comoAdmin('recetas_guardar', {
    producto_id: producto.id,
    rinde: 1,
    desperdicio_porcentaje: 0,
    renglones: insumos.map((insumo_id) => ({ insumo_id, cantidad: 1 })),
  });
}

/** Un insumo con dos compras que suben, otro proveedor mas caro y un pedido sin recibir. */
async function sembrarCasos() {
  const barato = await compras.proveedor();
  const caro = await compras.proveedor();
  const harina = await compras.forma(barato.id);
  await comprar(barato.id, harina.id, sumarDias(HOY, -10), 2_000_000);
  await comprar(barato.id, harina.id, HOY, 3_000_000);
  const localId = await localDe(harina.insumoId);
  await unirProveedor(harina.id, localId, caro.id, 4_500_000);
  const sinPrecio = await costos.insumo(null);
  const apagado = await costos.insumo(1_000);
  await enUnaReceta([sinPrecio.id, apagado.id]);
  await clienteSecretoDePruebas().from('insumos').update({ activo: false }).eq('id', apagado.id);
  await comoAdmin('compras_pedir', {
    proveedor_id: barato.id,
    renglones: [{ forma_de_compra_id: harina.id, cantidad: 1 }],
    clave: unaClave(),
  });
  return { barato, caro, harina: harina.insumoId, sinPrecio: sinPrecio.id, apagado: apagado.id };
}

async function localDe(insumoId: string) {
  const { data } = await clienteSecretoDePruebas()
    .from('insumos')
    .select('local_id')
    .eq('id', insumoId)
    .single();
  return data!.local_id;
}

describe('leerMateriaPrima', () => {
  it('con lo leido salen los cinco avisos de lo sembrado', async () => {
    const s = await sembrarCasos();
    const datos = await leerMateriaPrima(await clienteComo('admin'), HOY);
    const casos = casosDeMateriaPrima(datos, HOY);
    expect(casos.sinPrecio.map((i) => i.id)).toContain(s.sinPrecio);
    expect(casos.desactivados).toContainEqual(
      expect.objectContaining({ id: s.apagado, recetas: 1 }),
    );
    expect(casos.subas).toContainEqual(expect.objectContaining({ id: s.harina, porcentaje: 50 }));
    expect(casos.diferencias).toContainEqual(
      expect.objectContaining({
        id: s.harina,
        caro: s.caro.nombre,
        barato: s.barato.nombre,
        porcentaje: 50,
      }),
    );
    // El pedido se armo hoy: se mira desde dentro de una semana, cuando ya esta atrasado.
    const despues = casosDeMateriaPrima(datos, sumarDias(HOY, 7));
    expect(despues.atrasados).toContainEqual(
      expect.objectContaining({ proveedorId: s.barato.id, dias: 7 }),
    );
  });

  it('caja no lee nada', async () => {
    const datos = await leerMateriaPrima(await clienteComo('caja'), HOY);
    expect(datos).toEqual({
      insumos: [],
      usos: [],
      sinCosto: [],
      compras: [],
      uniones: [],
      pedidos: [],
    });
  });
});

describe('Materia prima con Sin precio en recetas', () => {
  it('muestra el que se usa sin precio y no los demas', async () => {
    const s = await sembrarCasos();
    const filtros = { busqueda: null, desactivados: false, pagina: 1, proveedor: null };
    const lista = await listarInsumos(await clienteComo('admin'), { ...filtros, sinPrecio: true });
    const ids = lista.filas.map((f) => f.id);
    expect(ids).toContain(s.sinPrecio);
    expect(ids).not.toContain(s.harina);
    expect(lista.total).toBe(ids.length);
  });
});

describe('datosDelMarco', () => {
  it('la barra lateral le muestra al admin los numeros de Materia prima y Proveedores', async () => {
    const s = await sembrarCasos();
    await clienteSecretoDePruebas()
      .from('compras')
      .update({ fecha_creacion: new Date(Date.now() - 8 * 86_400_000).toISOString() })
      .eq('proveedor_id', s.barato.id)
      .eq('estado', 'pedida');
    const cliente = await clienteComo('admin');
    const perfil = (await perfilPropio(cliente))!;
    const { enlaces } = await datosDelMarco({ cliente, perfil, estado: 'admin' });
    const numeroDe = (clave: string) => enlaces.find((e) => e.clave === clave)?.insignia;
    expect(numeroDe('materia-prima')).toBeGreaterThanOrEqual(3);
    expect(numeroDe('proveedores')).toBeGreaterThanOrEqual(1);
  });
});

describe('datosDelInicio', () => {
  it('trae los avisos de Materia prima en Para atender', async () => {
    await sembrarCasos();
    const { avisos } = await datosDelInicio(await clienteComo('admin'), HOY);
    expect(avisos.map((a) => a.texto)).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/desactivad/),
        expect.stringMatching(/no tienen? precio/),
        expect.stringMatching(/de diferencia|% más con/),
      ]),
    );
  });
});
