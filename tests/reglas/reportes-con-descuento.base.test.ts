import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { clienteSecretoDePruebas } from '../clientes';
import { sembrarVentaConRenglones } from '../reportes-de-prueba';
import { clienteComo } from '../sesiones';
import { borrarVentas, productoParaVender, type ParaVender } from '../ventas-de-prueba';

// Dias propios de abril de 2018, para no cruzarse con lo que siembran otros tests.
const DIA = '2018-04-03';
const DIA_CON_REDONDEO = '2018-04-04';
let a: ParaVender;
let b: ParaVender;
let ventas: string[] = [];

// El costo se escribe a mano: los productos de prueba no tienen receta.
async function ponerCosto(venta: string, producto: ParaVender, centavos: number) {
  const { error } = await clienteSecretoDePruebas()
    .from('renglones_de_venta')
    .update({ costo_unitario_centavos: centavos })
    .eq('venta_id', venta)
    .eq('producto_id', producto.productoId);
  if (error) throw new Error(`No pude poner el costo: ${error.message}`);
}

async function sembrar() {
  const conDescuento = await sembrarVentaConRenglones({
    fecha: DIA,
    renglones: [
      { producto: a, cantidad: 2, precioCentavos: 150000 },
      { producto: b, cantidad: 1, precioCentavos: 100000 },
    ],
    descuentoCentavos: 40000,
  });
  const sinDescuento = await sembrarVentaConRenglones({
    fecha: DIA,
    renglones: [{ producto: a, cantidad: 1, precioCentavos: 100000 }],
  });
  const conRedondeo = await sembrarVentaConRenglones({
    fecha: DIA_CON_REDONDEO,
    renglones: [
      { producto: a, cantidad: 1, precioCentavos: 100000 },
      { producto: b, cantidad: 2, precioCentavos: 100000 },
    ],
    descuentoCentavos: 10000,
  });
  ventas = [conDescuento, sinDescuento, conRedondeo];
  for (const venta of [conDescuento, sinDescuento]) {
    await ponerCosto(venta, a, 50000);
    await ponerCosto(venta, b, 20000);
  }
}

beforeAll(async () => {
  [a, b] = await Promise.all([productoParaVender(), productoParaVender()]);
  await sembrar();
}, 30_000);

afterAll(async () => {
  await borrarVentas(ventas, { categoriasDelMenu: [a.categoriaId, b.categoriaId] });
}, 30_000);

async function leer(funcion: string, dia = DIA) {
  const cliente = await clienteComo('admin');
  const { data, error } = await cliente.rpc(funcion as never, { desde: dia, hasta: dia } as never);
  expect(error).toBeNull();
  return data as unknown as Record<string, unknown>[];
}

const fila = (filas: Record<string, unknown>[], clave: string, id: string) =>
  filas.find((f) => f[clave] === id);

describe('reportes con descuento: el descuento se reparte entre los renglones', () => {
  it('ventas por producto suma lo cobrado de cada uno', async () => {
    const filas = await leer('reporte_ventas_por_producto');
    expect(fila(filas, 'producto_id', a.productoId)).toMatchObject({
      cantidad: 3,
      monto_centavos: 370000,
    });
    expect(fila(filas, 'producto_id', b.productoId)).toMatchObject({ monto_centavos: 90000 });
  });

  it('ventas por categoria suma lo cobrado', async () => {
    const filas = await leer('reporte_ventas_por_categoria');
    expect(fila(filas, 'categoria_id', a.categoriaId)).toMatchObject({ monto_centavos: 370000 });
    expect(fila(filas, 'categoria_id', b.categoriaId)).toMatchObject({ monto_centavos: 90000 });
  });

  it('la ganancia por producto sale de lo cobrado, no del precio entero', async () => {
    const filas = await leer('ganancia_por_producto');
    expect(fila(filas, 'producto_id', a.productoId)).toMatchObject({
      ventas_centavos: 370000,
      costo_centavos: 150000,
      ganancia_centavos: 220000,
    });
    expect(fila(filas, 'producto_id', b.productoId)).toMatchObject({
      ventas_centavos: 90000,
      ganancia_centavos: 70000,
    });
  });

  it('caja no lee lo cobrado de cada renglon', async () => {
    const { error } = await (
      await clienteComo('caja')
    ).rpc('renglones_cobrados', { desde: DIA, hasta: DIA });
    expect(error?.code).toBe('42501');
  });

  it('repartido no pierde ni suma un centavo: coincide con lo cobrado en el dia', async () => {
    const [porProducto, porDia] = await Promise.all([
      leer('reporte_ventas_por_producto', DIA_CON_REDONDEO),
      leer('reporte_ventas_por_dia', DIA_CON_REDONDEO),
    ]);
    const deLosProductos = [a, b].map((p) =>
      Number(fila(porProducto, 'producto_id', p.productoId)?.monto_centavos),
    );
    expect(deLosProductos.every(Number.isInteger)).toBe(true);
    expect(deLosProductos[0]! + deLosProductos[1]!).toBe(290000);
    expect(porDia).toEqual([expect.objectContaining({ monto_centavos: 290000 })]);
  });
});
