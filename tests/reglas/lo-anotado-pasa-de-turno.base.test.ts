import { afterEach, describe, expect, it } from 'vitest';
import { anotadoYSacadoDelTurno, movimientosDelTurno } from '../../src/lib/caja/consultasDeTurnos';
import {
  borrarAnotados,
  borrarCierres,
  datosDeCierre,
  diaLibre,
  diaSiguiente,
  sembrarCierre,
} from '../cierres-de-prueba';
import { clienteSecretoDePruebas } from '../clientes';
import { idDeCuentaDePrueba } from '../consultas-de-prueba';
import { idDeCategoria } from '../gastos-de-prueba';
import { idDelLocalPrincipal } from '../locales';
import { clienteComo } from '../sesiones';
import { borrarVentas, sembrarVentaConPago } from '../ventas-de-prueba';

// Revisión general (Santiago, 2026-12-21, pedido 240): un turno sin ventas no pide cierre, y lo que
// se anotó en él se perdía. Pasa al turno siguiente que cierra.

let cierres: string[] = [];
let movimientos: string[] = [];
let gastos: string[] = [];
let ventas: string[] = [];
afterEach(async () => {
  await borrarCierres(cierres);
  await borrarAnotados(movimientos, gastos);
  await borrarVentas(ventas);
  [cierres, movimientos, gastos, ventas] = [[], [], [], []];
});

const deLaCaja = async (fecha: string, turno: 1 | 2) => ({
  local_id: await idDelLocalPrincipal(clienteSecretoDePruebas()),
  fecha,
  turno,
  creado_por: await idDeCuentaDePrueba('caja'),
});

async function retiro(fecha: string, turno: 1 | 2, monto = 500000) {
  const fila = { ...(await deLaCaja(fecha, turno)), tipo: 'retiro' as const };
  const { data, error } = await clienteSecretoDePruebas()
    .from('movimientos_de_caja')
    .insert({ ...fila, monto_centavos: monto, detalle: 'Santiago' })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  movimientos.push(data.id);
  return data.id;
}

async function gasto(fecha: string, turno: 1 | 2) {
  const { data, error } = await clienteSecretoDePruebas()
    .from('gastos')
    .insert({
      ...(await deLaCaja(fecha, turno)),
      categoria_id: await idDeCategoria('Alquiler'),
      monto_centavos: 120000,
      descripcion: 'Hielo',
      medio_de_pago: 'efectivo_caja',
      anotado_en_el_turno: true,
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  gastos.push(data.id);
  return data.id;
}

const loAnotado = async (fecha: string, turno: 1 | 2) =>
  (await movimientosDelTurno(await clienteComo('caja'), fecha, turno)).map((m) => m.id);

async function cerrar(fecha: string, turno: 1 | 2, vistos: string[] = []) {
  const { data, error } = await (
    await clienteComo('caja')
  ).rpc('cierres_guardar', {
    datos: datosDeCierre(fecha, { turno, retiros: [], gastos: [], vistos }),
  });
  if (error) throw new Error(error.message);
  cierres.push(data);
  return data;
}

async function resultadoDe(fecha: string, id: string) {
  const { data } = await (
    await clienteComo('admin')
  ).rpc('cierres_con_resultado', { desde: fecha, hasta: fecha });
  return data?.find((c) => c.id === id);
}

describe('lo anotado en un turno sin ventas', () => {
  it('se ve en el turno siguiente y entra a su cierre', async () => {
    const fecha = diaLibre();
    const [r, g] = [await retiro(fecha, 1), await gasto(fecha, 1)];
    expect((await loAnotado(fecha, 2)).sort()).toEqual([r, g].sort());
    const id = await cerrar(fecha, 2);
    expect(await resultadoDe(fecha, id)).toMatchObject({
      retiros_centavos: 500000,
      gastos_centavos: 120000,
    });
    expect(await loAnotado(fecha, 2)).toEqual([]);
  });

  it('también el de la noche anterior', async () => {
    const fecha = diaLibre();
    const r = await retiro(fecha, 2);
    expect(await loAnotado(diaSiguiente(fecha), 1)).toEqual([r]);
  });

  it('lo que se saca al cerrar queda a la vista en ese cierre', async () => {
    const fecha = diaLibre();
    const r = await retiro(fecha, 1);
    await cerrar(fecha, 2, [r]);
    const sacado = await anotadoYSacadoDelTurno(await clienteComo('admin'), fecha, 2);
    expect(sacado).toHaveLength(1);
  });

  it('con el cierre cargado ya no se anula suelto', async () => {
    const fecha = diaLibre();
    const r = await retiro(fecha, 1);
    await cerrar(fecha, 2);
    const { error } = await (
      await clienteComo('admin')
    ).rpc('caja_anular_movimiento', { el_id: r, el_motivo: 'No va' });
    expect(error?.code).toBe('PC318');
  });
});

describe('lo que no pasa de turno', () => {
  it('si el turno vendió, espera su propio cierre', async () => {
    const fecha = diaLibre();
    ventas.push(await sembrarVentaConPago({ fecha, turno: 1, medio: 'efectivo', centavos: 1000 }));
    const r = await retiro(fecha, 1);
    expect(await loAnotado(fecha, 2)).toEqual([]);
    expect(await loAnotado(fecha, 1)).toEqual([r]);
  });

  it('con otro cierre en el medio, tampoco', async () => {
    const fecha = diaLibre();
    await retiro(fecha, 1);
    cierres.push((await sembrarCierre({ fecha, turno: 2 })).id);
    expect(await loAnotado(diaSiguiente(fecha), 1)).toEqual([]);
  });
});
