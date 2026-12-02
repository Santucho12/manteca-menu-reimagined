import { afterAll, describe, expect, it } from 'vitest';
import { datosDelMarco } from '../../src/lib/acceso/servidor';
import { diaEnArgentina } from '../../src/lib/fechas';
import { casosDeRecetas } from '../../src/lib/inicio/casosDeRecetas';
import { datosDelInicio } from '../../src/lib/inicio/consultas';
import { leerRecetasParaAvisar } from '../../src/lib/inicio/lecturasDeRecetas';
import { perfilPropio } from '../../src/lib/usuarios/consultas';
import { SiembraDeCostos, sembrarUnidades, type DatosDeReceta } from '../costos-de-prueba';
import { clienteComo } from '../sesiones';

// Pedido 141: lo que Inicio y la barra leen de la base para avisar errores de carga en las
// recetas, con la sesion del admin.
const siembra = new SiembraDeCostos();
afterAll(() => siembra.borrar(), 120_000);

const HOY = diaEnArgentina(new Date());

async function guardar(datos: DatosDeReceta) {
  const { error } = await (await clienteComo('admin')).rpc('recetas_guardar', { datos });
  expect(error).toBeNull();
}

async function producto() {
  const { categoria, producto } = await siembra.menu();
  await sembrarUnidades(categoria, 0, 1);
  return producto.id;
}

// Tres recetas con 300 g de harina y una con 300.000; una que rinde 1 con 2 kg; una que subio.
async function sembrarCasos() {
  const harina = await siembra.insumo(3_200_000, 25_000);
  const con = (cantidad: number) => [{ insumo_id: harina.id, cantidad }];
  for (let i = 0; i < 3; i++)
    await guardar({ producto_id: await producto(), rinde: 10, renglones: con(300) });
  const rara = await producto();
  await guardar({ producto_id: rara, rinde: 10, renglones: con(300_000) });
  const sinRinde = await producto();
  await guardar({ producto_id: sinRinde, rinde: 1, renglones: con(2000) });
  const cambiada = await producto();
  await guardar({ producto_id: cambiada, rinde: 10, renglones: con(300) });
  await guardar({ producto_id: cambiada, rinde: 10, renglones: con(600) });
  return { rara, sinRinde, cambiada };
}

describe('leerRecetasParaAvisar', () => {
  it('con lo leido salen la cantidad rara, el rinde 1 y el cambio fuerte', async () => {
    const s = await sembrarCasos();
    const casos = casosDeRecetas(await leerRecetasParaAvisar(await clienteComo('admin')), HOY);
    expect(casos.cantidadesRaras.map((c) => c.productoId)).toContain(s.rara);
    expect(casos.rindesSospechosos.map((c) => c.productoId)).toContain(s.sinRinde);
    expect(casos.cambiosFuertes).toContainEqual(
      expect.objectContaining({ productoId: s.cambiada, porcentaje: 100 }),
    );
  });

  it('Inicio los muestra y la barra los suma en Costos', async () => {
    const cliente = await clienteComo('admin');
    const { avisos } = await datosDelInicio(cliente, HOY);
    const deCostos = avisos.filter((a) => a.seccion === 'costos').map((a) => a.texto);
    expect(deCostos.some((t) => t.includes('rinde 1') || t.includes('rinden 1'))).toBe(true);
    const perfil = (await perfilPropio(cliente))!;
    const { enlaces } = await datosDelMarco({ cliente, perfil, estado: 'admin' });
    expect(enlaces.find((e) => e.clave === 'costos')?.insignia).toBeGreaterThanOrEqual(3);
  });

  it('caja no lee recetas', async () => {
    const leido = await leerRecetasParaAvisar(await clienteComo('caja'));
    expect(leido.recetas).toEqual([]);
  });
});
