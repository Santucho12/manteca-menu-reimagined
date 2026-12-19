import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { datosDelMarco } from '../../src/lib/acceso/servidor';
import { cuantosDebajoDelMinimo } from '../../src/lib/costos/consultas';
import { guardarReceta } from '../../src/lib/costos/escritura';
import { diaEnArgentina } from '../../src/lib/fechas';
import { casosDeMenu } from '../../src/lib/inicio/casosDeMenu';
import { avisosDelEncargado, datosDelInicio } from '../../src/lib/inicio/consultas';
import { DIAS_DEL_PROMEDIO, ticketPromedio } from '../../src/lib/inicio/fueraDeLoNormal';
import { leerMenuParaAvisar } from '../../src/lib/inicio/lecturasDeMenu';
import { leerFueraDeLoNormal } from '../../src/lib/inicio/lecturasDeVentas';
import { ventasPorDia } from '../../src/lib/reportes/consultas';
import { sumarDias } from '../../src/lib/reportes/periodos';
import { perfilPropio } from '../../src/lib/usuarios/consultas';
import { SiembraDeCostos, sembrarUnidades } from '../costos-de-prueba';
import { borrarCuentaTemporal, crearCuentaTemporal } from '../cuentas-temporales';
import { clienteComo } from '../sesiones';

// Pedido 231: el encargado entra a lo mismo que el admin, sin Reportes, cuentas ni recargos.
const HOY = diaEnArgentina(new Date());
const siembra = new SiembraDeCostos();
let cuenta = '';

// Una cuenta que espera rol y un producto que se vende a $500 y cuesta $350.
beforeAll(async () => {
  cuenta = (await crearCuentaTemporal({})).id;
  const { categoria, producto } = await siembra.menu([50_000, null]);
  const insumo = await siembra.insumo(1_000);
  await sembrarUnidades(categoria, 0, 1);
  const receta = await guardarReceta(await clienteComo('admin'), {
    productoId: producto.id,
    presentacionId: '',
    rinde: '1',
    desperdicio: '0',
    renglones: [{ insumoId: insumo.id, cantidad: '35' }],
  });
  if (!receta.ok) throw new Error(receta.mensaje);
}, 60_000);
afterAll(async () => {
  await siembra.borrar();
  await borrarCuentaTemporal(cuenta);
}, 60_000);

async function numerosDe(estado: 'admin' | 'encargado') {
  const cliente = await clienteComo(estado);
  const perfil = (await perfilPropio(cliente))!;
  const { enlaces } = await datosDelMarco({ cliente, perfil, estado });
  return Object.fromEntries(enlaces.map(({ clave, insignia }) => [clave, insignia ?? 0]));
}

describe('el encargado al entrar', () => {
  it('en Inicio tiene los avisos del admin, sin las cuentas ni los recargos', async () => {
    const { avisos: delAdmin } = await datosDelInicio(await clienteComo('admin'), HOY);
    const noLeTocan = delAdmin.filter((a) => a.seccion === 'usuarios' || /recargo/.test(a.texto));
    expect(noLeTocan.length).toBeGreaterThanOrEqual(2);
    expect(await avisosDelEncargado(await clienteComo('encargado'), HOY)).toEqual(
      delAdmin.filter((a) => !noLeTocan.includes(a)),
    );
  });

  it('en la barra tiene los mismos números; en Costos no suma los recargos', async () => {
    const admin = await clienteComo('admin');
    const [suyos, delAdmin] = [await numerosDe('encargado'), await numerosDe('admin')];
    const { pocoMargen } = casosDeMenu(await leerMenuParaAvisar(admin, HOY));
    const { usuarios, reportes, costos, ...iguales } = delAdmin;
    expect([usuarios! > 0, reportes]).toEqual([true, 0]);
    expect(suyos).toEqual({
      ...iguales,
      costos: costos! - (await cuantosDebajoDelMinimo(admin)) - pocoMargen.length,
    });
  });

  it.each(['admin', 'encargado'] as const)(
    'el ticket promedio que usa el aviso de %s es el de Reportes',
    async (rol) => {
      const periodo = { desde: sumarDias(HOY, -DIAS_DEL_PROMEDIO), hasta: sumarDias(HOY, -1) };
      const esperado = ticketPromedio(await ventasPorDia(await clienteComo('admin'), periodo));
      const { promedioCentavos } = await leerFueraDeLoNormal(await clienteComo(rol), HOY);
      expect(promedioCentavos).toBe(esperado);
    },
  );
});
