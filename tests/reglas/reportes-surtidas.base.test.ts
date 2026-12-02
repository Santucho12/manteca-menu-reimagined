import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fecharProducto, sembrarVentaCompleta } from '../apartados-de-prueba';
import { sembrarCategoria, sembrarProducto, type CategoriaSembrada } from '../menu-de-prueba';
import { clienteComo } from '../sesiones';
import { borrarVentas, type ParaVender } from '../ventas-de-prueba';

// Marzo de 2016 es de este archivo. Una categoría con tres productos: el primero se vende solo; el
// segundo no se vende, pero la categoría vende 2 surtidas; el tercero se creó después de marzo.
const PERIODO = { desde: '2016-03-01', hasta: '2016-03-31' };
let categoria: CategoriaSembrada;
let vendido: ParaVender;
let sinVender: { id: string };
let nuevo: { id: string };
const ventas: string[] = [];

async function sembrarMenu() {
  categoria = await sembrarCategoria();
  const [uno, dos, tres] = [
    await sembrarProducto(categoria),
    await sembrarProducto(categoria),
    await sembrarProducto(categoria),
  ];
  const forma = categoria.presentaciones[0]!;
  vendido = {
    productoId: uno.id,
    presentacionId: forma.id,
    categoriaId: categoria.id,
    texto: `${uno.nombre} · ${forma.nombre}`,
  };
  [sinVender, nuevo] = [dos, tres];
  await Promise.all([fecharProducto(uno.id, '2016-01-01'), fecharProducto(dos.id, '2016-01-01')]);
}

beforeAll(async () => {
  await sembrarMenu();
  const forma = categoria.presentaciones[0]!;
  const surtida = {
    surtida: { presentacionId: forma.id, texto: `${categoria.nombre} surtidas · ${forma.nombre}` },
  };
  ventas.push(
    await sembrarVentaCompleta({
      fecha: '2016-03-10',
      renglones: [{ producto: vendido, cantidad: 1, precioCentavos: 100000 }],
    }),
    await sembrarVentaCompleta({
      fecha: '2016-03-11',
      renglones: [{ producto: surtida, cantidad: 2, precioCentavos: 50000 }],
    }),
  );
}, 60_000);

afterAll(async () => {
  await borrarVentas(ventas, { categoriasDelMenu: [categoria.id] });
}, 60_000);

async function leer(funcion: string) {
  const cliente = await clienteComo('admin');
  const { data, error } = await cliente.rpc(funcion as never, PERIODO as never);
  expect(error).toBeNull();
  return data as unknown as Record<string, unknown>[];
}

describe('las facturas surtidas', () => {
  it('suman a su categoría, no a «Sin vincular»', async () => {
    expect(await leer('reporte_ventas_por_categoria')).toEqual([
      {
        categoria_id: categoria.id,
        categoria: categoria.nombre,
        ventas: 2,
        monto_centavos: 200000,
      },
    ]);
  });

  it('por producto van como «<categoría> surtidas», con su categoría y su forma', async () => {
    expect(await leer('reporte_ventas_por_producto')).toContainEqual({
      producto_id: null,
      producto: `${categoria.nombre} surtidas`,
      categoria_id: categoria.id,
      categoria: categoria.nombre,
      presentacion: categoria.presentaciones[0]!.nombre,
      cantidad: 2,
      monto_centavos: 100000,
    });
  });

  it('en la ganancia van aparte, con su categoría', async () => {
    expect(await leer('ganancia_por_producto')).toContainEqual(
      expect.objectContaining({
        producto_id: null,
        categoria_id: categoria.id,
        producto: `${categoria.nombre} surtidas`,
        ventas_centavos: 100000,
      }),
    );
  });
});

describe('lo que no se vendió', () => {
  it('avisa que su categoría vendió surtidas, y no lista lo creado después del período', async () => {
    const filas = await leer('reporte_productos_sin_ventas');
    expect(filas).toContainEqual(
      expect.objectContaining({ producto_id: sinVender.id, categoria_con_surtidas: true }),
    );
    const ids = filas.map((f) => f.producto_id);
    expect(ids).not.toContain(vendido.productoId);
    expect(ids).not.toContain(nuevo.id);
  });
});
