import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  borrarCategoriasConSusGastos,
  borrarGastos,
  pagarLoDelFijo,
  sembrarCategoriaDeGasto,
  sembrarGasto,
  sembrarPorPagar,
  sembrarRecurrente,
} from '../gastos-de-prueba';
import { borrarProveedores, sembrarProveedor } from '../proveedores-de-prueba';
import { clienteComo } from '../sesiones';

// Septiembre de 2017 es de este archivo. Cada número esperado está hecho a mano.
const PERIODO = { desde: '2017-09-01', hasta: '2017-09-30' };
let categoria: { id: string };
let molino: { id: string; nombre: string };
let lacteos: { id: string; nombre: string };
let fijo: { id: string };
let alquiler: { id: string };

beforeAll(async () => {
  [categoria, molino, lacteos, alquiler] = await Promise.all([
    sembrarCategoriaDeGasto(),
    sembrarProveedor(),
    sembrarProveedor(),
    sembrarCategoriaDeGasto({ fija: true }),
  ]);
  // Un gasto suelto de $400 en una categoría marcada como fija: cuenta como fijo.
  await sembrarGasto({ categoriaId: alquiler.id, fecha: '2017-09-07', montoCentavos: 40000 });
  const deLaCategoria = { categoriaId: categoria.id };
  await Promise.all([
    sembrarGasto({
      ...deLaCategoria,
      fecha: '2017-09-02',
      montoCentavos: 100000,
      proveedorId: molino.id,
    }),
    sembrarGasto({
      ...deLaCategoria,
      fecha: '2017-09-03',
      montoCentavos: 50000,
      proveedorId: molino.id,
    }),
    sembrarGasto({
      ...deLaCategoria,
      fecha: '2017-09-04',
      montoCentavos: 70000,
      proveedorId: lacteos.id,
    }),
    sembrarGasto({ ...deLaCategoria, fecha: '2017-09-05', montoCentavos: 30000 }),
    sembrarGasto({
      ...deLaCategoria,
      fecha: '2017-09-06',
      montoCentavos: 999999,
      proveedorId: lacteos.id,
      anulado: true,
    }),
  ]);
  // Un fijo de $2.000 que dejó su pago por pagar y se pagó el 10.
  fijo = await sembrarRecurrente({ primerVencimiento: '2017-09-10', montoCentavos: 200000 });
  await sembrarPorPagar({
    recurrenteId: fijo.id,
    vencimiento: '2017-09-10',
    montoCentavos: 200000,
    categoriaId: categoria.id,
  });
  await pagarLoDelFijo(fijo.id, '2017-09-10');
}, 60_000);

afterAll(async () => {
  await borrarGastos({ recurrentes: [fijo.id] });
  await borrarCategoriasConSusGastos([categoria.id, alquiler.id]);
  await borrarProveedores([molino.id, lacteos.id]);
}, 60_000);

async function leer(funcion: string, rol: 'admin' | 'adminOtroLocal' = 'admin') {
  const cliente = await clienteComo(rol);
  const { data, error } = await cliente.rpc(funcion as never, PERIODO as never);
  expect(error).toBeNull();
  return data as unknown as Record<string, unknown>[];
}

describe('gastos por proveedor', () => {
  it('suma cada proveedor sin lo anulado, y lo sin proveedor va al final', async () => {
    expect(await leer('reporte_gastos_por_proveedor')).toEqual([
      { proveedor_id: molino.id, proveedor: molino.nombre, gastos: 2, monto_centavos: 150000 },
      { proveedor_id: lacteos.id, proveedor: lacteos.nombre, gastos: 1, monto_centavos: 70000 },
      { proveedor_id: null, proveedor: 'Sin proveedor', gastos: 3, monto_centavos: 270000 },
    ]);
  });
});

describe('gastos fijos y variables', () => {
  it('lo que pagó un fijo y lo de una categoría fija es fijo; el resto, variable', async () => {
    // $2.000 del fijo y $400 de la categoría fija; variables, $2.500; juntos, los $4.900 de gastos.
    expect(await leer('reporte_gastos_fijos')).toEqual([
      { fijos_centavos: 240000, variables_centavos: 250000 },
    ]);
  });

  it('el admin de otro local no ve los gastos de este', async () => {
    expect(await leer('reporte_gastos_por_proveedor', 'adminOtroLocal')).toEqual([]);
    expect(await leer('reporte_gastos_fijos', 'adminOtroLocal')).toEqual([
      { fijos_centavos: 0, variables_centavos: 0 },
    ]);
  });
});
