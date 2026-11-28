import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fecharProducto, sembrarVentaCompleta, type VentaCompleta } from '../apartados-de-prueba';
import { idDeCuentaDePrueba } from '../consultas-de-prueba';
import { sembrarCategoria, sembrarProducto } from '../menu-de-prueba';
import { clienteComo } from '../sesiones';
import { borrarVentas, productoParaVender, type ParaVender } from '../ventas-de-prueba';

// Mayo de 2017 es de este archivo: el 1 es lunes. Cada número esperado está hecho a mano.
const PERIODO = { desde: '2017-05-01', hasta: '2017-05-31' };
let a: ParaVender;
let b: ParaVender;
let sinVender: { id: string };
let oculto: { id: string };
let soloCancelado: ParaVender;
const ventas: string[] = [];
const ids: Record<string, string> = {};

const uno = (producto: ParaVender, cantidad = 1, precioCentavos = 100000) => ({
  producto,
  cantidad,
  precioCentavos,
});

function lasVentas(): Record<string, VentaCompleta> {
  return {
    // Lunes 1, 09:30 en Argentina, Mediodía: $2.000 en efectivo, la cobra Caja.
    v1: {
      fecha: '2017-05-01',
      cerradaEn: '2017-05-01T12:30:00Z',
      turno: 1,
      renglones: [uno(a, 2)],
    },
    // Lunes 8, 20:10: $1.000 de a y b a $500 (el menú dice $1.000), 10 % de descuento ($150).
    v2: {
      fecha: '2017-05-08',
      cerradaEn: '2017-05-08T23:10:00Z',
      renglones: [uno(a), { ...uno(b, 1, 50000), precioCambiado: true }],
      descuentoCentavos: 15000,
      motivoDescuento: 'Cliente frecuente',
      motivoPrecio: 'Promo',
      pagos: [
        { medio: 'debito', centavos: 100000 },
        { medio: 'efectivo', centavos: 35000 },
      ],
      cobro: 'admin',
    },
    // Martes 2, 23:30 en Argentina (ya es 3 en UTC): QR, editada por Caja.
    v3: {
      fecha: '2017-05-02',
      cerradaEn: '2017-05-03T02:30:00Z',
      renglones: [uno(a)],
      pagos: [{ medio: 'qr', centavos: 100000 }],
      editada: { por: 'caja', motivo: 'Me equivoqué de producto' },
    },
    // Miércoles 3, cargada otro día: sin hora; sin pagos ni quién la cobró (como una vieja).
    v4: {
      fecha: '2017-05-03',
      cerradaEn: '2017-05-10T15:00:00Z',
      renglones: [uno(a)],
      pagos: [],
      cobro: null,
    },
    v5: {
      fecha: '2017-05-04',
      renglones: [uno(a, 3)],
      anulada: { por: 'admin', motivo: 'Cargada dos veces' },
    },
    v6: { fecha: '2017-05-05', renglones: [uno(soloCancelado)], estado: 'cancelada' },
    v7: { fecha: '2017-05-01', renglones: [uno(a)], otroLocal: true, cobro: null },
  };
}

let categoriaSinVender: string;

beforeAll(async () => {
  [a, b, soloCancelado] = await Promise.all([
    productoParaVender(),
    productoParaVender(),
    productoParaVender(),
  ]);
  const categoria = await sembrarCategoria();
  categoriaSinVender = categoria.id;
  [sinVender, oculto] = await Promise.all([
    sembrarProducto(categoria),
    sembrarProducto(categoria, { visible: false }),
  ]);
  // Lo que no se vendió no lista lo creado después del período: estos ya existían en mayo de 2017.
  await Promise.all(
    [sinVender.id, soloCancelado.productoId].map((id) => fecharProducto(id, '2017-01-01')),
  );
  for (const [clave, venta] of Object.entries(lasVentas())) {
    ids[clave] = await sembrarVentaCompleta(venta);
    ventas.push(ids[clave]);
  }
}, 60_000);

afterAll(async () => {
  await borrarVentas(ventas, {
    categoriasDelMenu: [a, b, soloCancelado].map((p) => p.categoriaId).concat(categoriaSinVender),
  });
}, 60_000);

async function leer(funcion: string, rol: 'admin' | 'adminOtroLocal' = 'admin') {
  const cliente = await clienteComo(rol);
  const { data, error } = await cliente.rpc(funcion as never, PERIODO as never);
  expect(error).toBeNull();
  return data as unknown as Record<string, unknown>[];
}

describe('ventas por momento', () => {
  it('cada venta con su día de la semana, su hora en Argentina y su turno', async () => {
    expect(await leer('reporte_ventas_por_momento')).toEqual([
      { dia_semana: 1, hora: 9, turno: 1, ventas: 1, monto_centavos: 200000 },
      { dia_semana: 1, hora: 20, turno: 2, ventas: 1, monto_centavos: 135000 },
      { dia_semana: 2, hora: 23, turno: 2, ventas: 1, monto_centavos: 100000 },
      { dia_semana: 3, hora: null, turno: 2, ventas: 1, monto_centavos: 100000 },
    ]);
  });
});

describe('ventas por medio de pago', () => {
  it('reparte los pagos y lo que no tiene medio, y suma el total de Ventas', async () => {
    expect(await leer('reporte_ventas_por_medio')).toEqual([
      { medio: 'efectivo', ventas: 2, monto_centavos: 235000 },
      { medio: 'debito', ventas: 1, monto_centavos: 100000 },
      { medio: 'qr', ventas: 1, monto_centavos: 100000 },
      { medio: 'sin_medio', ventas: 1, monto_centavos: 100000 },
    ]);
  });
});

describe('ventas por persona', () => {
  it('lo que cobró cada uno, sus descuentos, sus anuladas y lo que editó', async () => {
    const [caja, admin] = await Promise.all([
      idDeCuentaDePrueba('caja'),
      idDeCuentaDePrueba('admin'),
    ]);
    expect(await leer('reporte_ventas_por_persona')).toEqual([
      {
        persona_id: caja,
        persona: 'Prueba Caja',
        ventas: 2,
        monto_centavos: 300000,
        descuento_centavos: 0,
        anuladas: 1,
        anulado_centavos: 300000,
        editadas: 1,
      },
      {
        persona_id: admin,
        persona: 'Prueba Admin',
        ventas: 1,
        monto_centavos: 135000,
        descuento_centavos: 15000,
        anuladas: 0,
        anulado_centavos: 0,
        editadas: 0,
      },
      {
        persona_id: null,
        persona: 'Sin persona',
        ventas: 1,
        monto_centavos: 100000,
        descuento_centavos: 0,
        anuladas: 0,
        anulado_centavos: 0,
        editadas: 0,
      },
    ]);
  });
});

describe('lo que se dejó de cobrar', () => {
  it('descuentos, precios bajados contra el menú, anuladas y editadas, con quién y por qué', async () => {
    const filas = await leer('reporte_lo_que_no_se_cobro');
    expect(filas.map((f) => f.venta_id)).toEqual([ids.v2, ids.v5, ids.v3]);
    expect(filas[0]).toMatchObject({
      fecha: '2017-05-08',
      persona: 'Prueba Admin',
      total_centavos: 135000,
      descuento_centavos: 15000,
      motivo_descuento: 'Cliente frecuente',
      bajado_centavos: 50000,
      motivo_precio: 'Promo',
      anulada: false,
      editada: false,
    });
    expect(filas[1]).toMatchObject({
      total_centavos: 300000,
      descuento_centavos: 0,
      bajado_centavos: 0,
      anulada: true,
      anulada_por: 'Prueba Admin',
      motivo_anulacion: 'Cargada dos veces',
    });
    expect(filas[2]).toMatchObject({
      editada: true,
      editada_por: 'Prueba Caja',
      motivo_edicion: 'Me equivoqué de producto',
    });
  });
});

describe('productos que no se vendieron', () => {
  it('los visibles con precio sin ninguna venta cerrada: no los vendidos ni los ocultos', async () => {
    const productos = (await leer('reporte_productos_sin_ventas')).map((f) => f.producto_id);
    expect(productos).toContain(sinVender.id);
    expect(productos).toContain(soloCancelado.productoId);
    expect(productos).not.toContain(a.productoId);
    expect(productos).not.toContain(b.productoId);
    expect(productos).not.toContain(oculto.id);
  });
});

describe('otro local', () => {
  it('el admin de otro local ve solo su venta, no las de este', async () => {
    const otro = (funcion: string) => leer(funcion, 'adminOtroLocal');
    expect(await otro('reporte_ventas_por_momento')).toEqual([
      { dia_semana: 1, hora: null, turno: 2, ventas: 1, monto_centavos: 100000 },
    ]);
    expect(await otro('reporte_ventas_por_medio')).toEqual([
      { medio: 'efectivo', ventas: 1, monto_centavos: 100000 },
    ]);
    expect(await otro('reporte_ventas_por_persona')).toEqual([
      expect.objectContaining({ persona_id: null, ventas: 1, monto_centavos: 100000 }),
    ]);
    expect(await otro('reporte_lo_que_no_se_cobro')).toEqual([]);
  });
});
