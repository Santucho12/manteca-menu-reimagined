import { afterAll, describe, expect, it } from 'vitest';
import { datosDelMarco } from '../../src/lib/acceso/servidor';
import { diaEnArgentina } from '../../src/lib/fechas';
import { casosDeMenu } from '../../src/lib/inicio/casosDeMenu';
import { datosDelInicio } from '../../src/lib/inicio/consultas';
import { leerMenuParaAvisar } from '../../src/lib/inicio/lecturasDeMenu';
import { perfilPropio } from '../../src/lib/usuarios/consultas';
import { borrarMenuDePrueba, sembrarCategoria, sembrarProducto } from '../menu-de-prueba';
import { clienteComo } from '../sesiones';

// Pedido 121: lo que Inicio y la barra leen de la base para avisar del Menu, con RLS.
const categorias: string[] = [];
afterAll(() => borrarMenuDePrueba(categorias), 120_000);

const HOY = diaEnArgentina(new Date());

async function sembrarCasos() {
  const conRaro = await sembrarCategoria({ presentaciones: ['Unidad'] });
  const vacia = await sembrarCategoria();
  categorias.push(conRaro.id, vacia.id);
  for (let i = 0; i < 4; i++) await sembrarProducto(conRaro, { precios: [120_000] });
  const raro = await sembrarProducto(conRaro, { precios: [12_000] });
  const sinPrecio = await sembrarProducto(conRaro, { precios: [null] });
  return { vacia: vacia.id, raro: raro.id, sinPrecio: sinPrecio.id };
}

describe('leerMenuParaAvisar', () => {
  it('con lo leido salen sin precio, precio raro, categoria vacia y sin receta', async () => {
    const s = await sembrarCasos();
    const casos = casosDeMenu(await leerMenuParaAvisar(await clienteComo('admin'), HOY));
    expect(casos.sinPrecio.map((p) => p.id)).toContain(s.sinPrecio);
    expect(casos.raros).toContainEqual(
      expect.objectContaining({ id: s.raro, precio: 12_000, normal: 120_000 }),
    );
    expect(casos.vacias.map((c) => c.id)).toContain(s.vacia);
    expect(casos.sinReceta.map((p) => p.id)).toContain(s.raro);
  });

  it('Inicio los muestra y la barra suma en Menu y en Costos', async () => {
    await sembrarCasos();
    const cliente = await clienteComo('admin');
    const { avisos } = await datosDelInicio(cliente, HOY);
    expect(avisos.some((a) => a.seccion === 'menu')).toBe(true);
    const perfil = (await perfilPropio(cliente))!;
    const { enlaces } = await datosDelMarco({ cliente, perfil, estado: 'admin' });
    const numeroDe = (clave: string) => enlaces.find((e) => e.clave === clave)?.insignia;
    expect(numeroDe('menu')).toBeGreaterThanOrEqual(3);
    expect(numeroDe('costos')).toBeGreaterThanOrEqual(1);
  });
});
