import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  cierresDelPeriodo,
  datosDelResultado,
  gastosFijos,
  gastosPorDia,
  gastosPorProveedor,
  loQueNoSeCobro,
  productosSinVentas,
  ventasPorCategoria,
  ventasPorDia,
  ventasPorMedio,
  ventasPorMomento,
  ventasPorPersona,
  ventasPorProducto,
} from '../../src/lib/reportes/consultas';
import { borrarCierres, sembrarCierre } from '../cierres-de-prueba';
import { idDeCuentaDePrueba } from '../consultas-de-prueba';
import {
  borrarCategoriasConSusGastos,
  sembrarCategoriaDeGasto,
  sembrarGasto,
} from '../gastos-de-prueba';
import { sembrarVentaConRenglones } from '../reportes-de-prueba';
import { clienteComo } from '../sesiones';
import { borrarVentas, productoParaVender, type ParaVender } from '../ventas-de-prueba';

// Mayo de 2018: un periodo propio, que no siembra ningun otro test.
const PERIODO = { desde: '2018-05-01', hasta: '2018-05-31' };
let producto: ParaVender;
let venta: string;
let categoria: { id: string; nombre: string };
let cierre: { id: string };

beforeAll(async () => {
  producto = await productoParaVender();
  categoria = await sembrarCategoriaDeGasto();
  venta = await sembrarVentaConRenglones({
    fecha: '2018-05-10',
    renglones: [{ producto, cantidad: 2, precioCentavos: 100000 }],
  });
  await sembrarGasto({ categoriaId: categoria.id, fecha: '2018-05-11', montoCentavos: 40000 });
  cierre = await sembrarCierre({ fecha: '2018-05-12' });
}, 30_000);

// Borrar habla muchas veces con la base de pruebas: los 10 segundos de un hook no alcanzan.
afterAll(async () => {
  await Promise.all([
    borrarVentas([venta], { categoriasDelMenu: [producto.categoriaId] }),
    borrarCategoriasConSusGastos([categoria.id]),
    borrarCierres([cierre.id]),
  ]);
}, 30_000);

describe('consultas de los reportes', () => {
  it('lee las ventas por dia, producto y categoria con la sesion del admin', async () => {
    const admin = await clienteComo('admin');
    expect(await ventasPorDia(admin, PERIODO)).toEqual([
      { dia: '2018-05-10', ventas: 1, monto_centavos: 200000 },
    ]);
    expect(await ventasPorProducto(admin, PERIODO)).toEqual([
      expect.objectContaining({
        producto_id: producto.productoId,
        cantidad: 2,
        monto_centavos: 200000,
      }),
    ]);
    expect(await ventasPorCategoria(admin, PERIODO)).toEqual([
      expect.objectContaining({ categoria_id: producto.categoriaId, ventas: 1 }),
    ]);
  });

  it('lee los gastos del periodo', async () => {
    expect(await gastosPorDia(await clienteComo('admin'), PERIODO)).toEqual([
      {
        dia: '2018-05-11',
        categoria_id: categoria.id,
        categoria: categoria.nombre,
        monto_centavos: 40000,
      },
    ]);
  });

  it('lee los cierres con quien los cargo, lo declarado y la diferencia de cada medio', async () => {
    // $10.000 de fondo, sin ventas y $20.000 contados: sobran $10.000 de efectivo.
    expect(await cierresDelPeriodo(await clienteComo('admin'), PERIODO)).toEqual([
      {
        fecha: '2018-05-12',
        turno: 2,
        personaId: await idDeCuentaDePrueba('caja'),
        persona: 'Prueba Caja',
        declaradoCentavos: 2000000,
        estado: 'con_diferencia',
        faltanteCentavos: 0,
        sobranteCentavos: 1000000,
        medios: [{ medio: 'efectivo', diferenciaCentavos: 1000000, fuera: true }],
        retirosCentavos: 0,
        ingresosCentavos: 0,
        gastosCentavos: 0,
      },
    ]);
  });

  it('las lecturas nuevas devuelven filas, y fijos y variables una sola', async () => {
    const admin = await clienteComo('admin');
    const vacio = { desde: '2016-01-01', hasta: '2016-01-31' };
    expect(await ventasPorMedio(admin, vacio)).toEqual([]);
    expect(await ventasPorMomento(admin, vacio)).toEqual([]);
    expect(await ventasPorPersona(admin, vacio)).toEqual([]);
    expect(await loQueNoSeCobro(admin, vacio)).toEqual([]);
    expect(await gastosPorProveedor(admin, vacio)).toEqual([]);
    expect(await gastosFijos(admin, vacio)).toEqual({ fijos_centavos: 0, variables_centavos: 0 });
    expect(Array.isArray(await productosSinVentas(admin, vacio))).toBe(true);
  });

  it('junta ventas y gastos y calcula el resultado', async () => {
    const datos = await datosDelResultado(await clienteComo('admin'), PERIODO);
    expect(datos.vacio).toBe(false);
    expect(datos.resultado.resultadoCentavos).toBe(160000);
    const nada = await datosDelResultado(await clienteComo('admin'), {
      desde: '2017-01-01',
      hasta: '2017-01-31',
    });
    expect(nada.vacio).toBe(true);
  });

  it('a caja le avisa que no puede', async () => {
    await expect(ventasPorDia(await clienteComo('caja'), PERIODO)).rejects.toThrow(
      'No pudimos leer el reporte',
    );
  });
});
