import { describe, expect, it } from 'vitest';
import type { GananciaLeida } from './ganancia';
import {
  avisoSinDetalle,
  categoriasConGanancia,
  anchoDeBarra,
  barraDelRecargo,
  ETIQUETAS_DE_PRODUCTOS,
  formasDelProducto,
  notaDeLaGanancia,
  productosConGanancia,
  totalesDeProductos,
  ventasSinDetalle,
} from './productos';
import type { RenglonDeProducto, VentaDeCategoria } from './ventas';

const RENGLONES: RenglonDeProducto[] = [
  {
    producto_id: 'a',
    producto: 'Medialuna',
    categoria_id: 'fac',
    categoria: 'Facturas',
    presentacion: 'Unidad',
    cantidad: 10,
    monto_centavos: 100000,
  },
  {
    producto_id: 'a',
    producto: 'Medialuna',
    categoria_id: 'fac',
    categoria: 'Facturas',
    presentacion: 'Docena',
    cantidad: 2,
    monto_centavos: 200000,
  },
  {
    producto_id: 'b',
    producto: 'Café',
    categoria_id: 'caf',
    categoria: 'Café',
    presentacion: 'Chico',
    cantidad: 5,
    monto_centavos: 150000,
  },
  {
    producto_id: null,
    producto: 'Fudo X',
    categoria_id: null,
    categoria: null,
    presentacion: '',
    cantidad: 1,
    monto_centavos: 50000,
  },
];
const GANANCIA: GananciaLeida[] = [
  {
    producto_id: 'a',
    categoria_id: 'fac',
    producto: 'Medialuna',
    unidades: 12,
    ventas_centavos: 300000,
    costo_centavos: 100000,
    ganancia_centavos: 200000,
    sin_costo: 0,
  },
  {
    producto_id: 'b',
    categoria_id: 'caf',
    producto: 'Café',
    unidades: 5,
    ventas_centavos: 150000,
    costo_centavos: 0,
    ganancia_centavos: 0,
    sin_costo: 2,
  },
  {
    producto_id: null,
    categoria_id: null,
    producto: 'Fudo X',
    unidades: 1,
    ventas_centavos: 50000,
    costo_centavos: 0,
    ganancia_centavos: 0,
    sin_costo: 1,
  },
];
const CATEGORIAS: VentaDeCategoria[] = [
  { categoria_id: 'fac', categoria: 'Facturas', ventas: 3, monto_centavos: 300000 },
  { categoria_id: 'caf', categoria: 'Café', ventas: 5, monto_centavos: 150000 },
  { categoria_id: null, categoria: 'Sin vincular', ventas: 1, monto_centavos: 50000 },
];
const suma = (filas: { ventasCentavos: number }[]) =>
  filas.reduce((s, f) => s + f.ventasCentavos, 0);

describe('productosConGanancia', () => {
  it('cada producto con lo vendido de cada forma, su costo y lo que deja; sin vincular al final', () => {
    const filas = productosConGanancia(RENGLONES, GANANCIA);
    expect(filas[0]).toEqual({
      clave: 'a',
      nombre: 'Medialuna',
      presentaciones: [
        { nombre: 'Docena', cantidad: 2, montoCentavos: 200000 },
        { nombre: 'Unidad', cantidad: 10, montoCentavos: 100000 },
      ],
      ventasCentavos: 300000,
      costoCentavos: 100000,
      gananciaCentavos: 200000,
      porcentaje: 200, // El recargo: ganancia / costo (pedido 222).
      sinCosto: 0,
    });
    expect(filas[1]).toMatchObject({ clave: 'b', porcentaje: null, sinCosto: 2 });
    expect(filas[2]).toMatchObject({ clave: 'sin-vincular', nombre: 'Sin vincular', sinCosto: 1 });
    expect(suma(filas)).toBe(500000);
  });

  it('un producto vendido sin fila de ganancia queda sin costo', () => {
    const [fila] = productosConGanancia(RENGLONES.slice(0, 1), []);
    expect(fila).toMatchObject({ ventasCentavos: 100000, costoCentavos: 0, porcentaje: null });
  });
});

describe('las facturas surtidas', () => {
  const surtida: RenglonDeProducto = {
    producto_id: null,
    producto: 'Facturas surtidas',
    categoria_id: 'fac',
    categoria: 'Facturas',
    presentacion: 'Docena',
    cantidad: 2,
    monto_centavos: 40000,
  };
  const deLaSurtida: GananciaLeida = {
    producto_id: null,
    categoria_id: 'fac',
    producto: 'Facturas surtidas',
    unidades: 2,
    ventas_centavos: 40000,
    costo_centavos: 0,
    ganancia_centavos: 0,
    sin_costo: 1,
  };

  it('van en su fila, con su costo, y no se mezclan con lo sin vincular', () => {
    const filas = productosConGanancia([...RENGLONES, surtida], [...GANANCIA, deLaSurtida]);
    expect(filas.find((f) => f.clave === 'surtidas-fac')).toMatchObject({
      nombre: 'Facturas surtidas',
      ventasCentavos: 40000,
      sinCosto: 1,
    });
    expect(filas.find((f) => f.clave === 'sin-vincular')).toMatchObject({ sinCosto: 1 });
  });

  it('suman a su categoría', () => {
    const categorias = categoriasConGanancia(
      [...RENGLONES, surtida],
      [...GANANCIA, deLaSurtida],
      [{ categoria_id: 'fac', categoria: 'Facturas', ventas: 4, monto_centavos: 340000 }],
    );
    expect(categorias[0]).toMatchObject({ clave: 'fac', costoCentavos: 100000, sinCosto: 1 });
  });
});

describe('notaDeLaGanancia', () => {
  const totales = { ventasCentavos: 500000, costoCentavos: 100000, gananciaCentavos: 200000 };

  it('sin nada sin costo, dice que resta los insumos y no los gastos (pedido 155)', () => {
    expect(notaDeLaGanancia({ ...totales, sinCosto: 0 })).toBe(
      'Ventas menos el costo de los productos, falta restarle los gastos',
    );
  });

  it('con algo sin costo, dice sobre cuánto de lo vendido se calcula', () => {
    expect(notaDeLaGanancia({ ...totales, sinCosto: 3 })).toBe(
      'De los $3.000,00 vendidos con costo; el resto no tiene',
    );
  });

  it('si nada tiene costo, lo dice', () => {
    const sinNada = { ventasCentavos: 500000, costoCentavos: 0, gananciaCentavos: 0, sinCosto: 4 };
    expect(notaDeLaGanancia(sinNada)).toBe('Nada de lo vendido tiene costo cargado');
  });
});

describe('ventasSinDetalle', () => {
  it('lo vendido que no tiene productos es lo que falta para llegar a Ventas', () => {
    expect(ventasSinDetalle(500000, 400000)).toBe(100000);
    expect(ventasSinDetalle(500000, 500000)).toBeNull();
    expect(ventasSinDetalle(0, 0)).toBeNull();
  });

  it('el aviso dice cuánto y por qué no está en la tabla', () => {
    expect(avisoSinDetalle(100000)).toBe(
      '$1.000,00 vendidos no tienen el detalle de sus productos (como las ventas viejas, cargadas sin productos): no están en esta tabla.',
    );
  });
});

describe('totalesDeProductos', () => {
  it('suma ventas, costo, ganancia y lo que no tiene costo', () => {
    expect(totalesDeProductos(productosConGanancia(RENGLONES, GANANCIA))).toEqual({
      ventasCentavos: 500000,
      costoCentavos: 100000,
      gananciaCentavos: 200000,
      sinCosto: 3,
      productosSinCosto: 2,
    });
  });
});

describe('categoriasConGanancia', () => {
  it('suma el costo y la ganancia de sus productos, con las ventas que la incluyen', () => {
    const filas = categoriasConGanancia(RENGLONES, GANANCIA, CATEGORIAS);
    expect(filas[0]).toEqual({
      clave: 'fac',
      nombre: 'Facturas',
      ventas: 3,
      ventasCentavos: 300000,
      costoCentavos: 100000,
      gananciaCentavos: 200000,
      porcentaje: 200, // El recargo: ganancia / costo (pedido 222).
      sinCosto: 0,
    });
    expect(filas[1]).toMatchObject({ clave: 'caf', sinCosto: 2, porcentaje: null });
    expect(filas[2]).toMatchObject({ clave: 'sin-vincular', sinCosto: 1 });
    expect(suma(filas)).toBe(suma(productosConGanancia(RENGLONES, GANANCIA)));
  });
});

describe('las tarjetas de Productos (pedido 155)', () => {
  it('dicen que el costo y la ganancia son de los insumos, para no confundirlos con Balance', () => {
    expect(ETIQUETAS_DE_PRODUCTOS).toEqual({
      costo: 'Costo de los productos',
      ganancia: 'Ganancia',
    });
  });
});

describe('la tabla de Productos (pedido 157)', () => {
  it('cada forma vendida en una pastilla: cuántas y de qué forma, con su monto aparte', () => {
    const presentaciones = [
      { nombre: 'Docena', cantidad: 62, montoCentavos: 124000000 },
      { nombre: '', cantidad: 1.5, montoCentavos: 300 },
    ];
    expect(formasDelProducto(presentaciones)).toEqual([
      { texto: '62 × Docena', monto: '$1.240.000,00' },
      { texto: '1,5 × Sin presentación', monto: '$3,00' },
    ]);
  });

  it('la barrita de Deja va de 0 a 100, aunque la ganancia sea negativa', () => {
    expect(anchoDeBarra(85.6)).toBe(85.6);
    expect(anchoDeBarra(-20)).toBe(0);
    expect(anchoDeBarra(120)).toBe(100);
  });

  // Pedido 243: casi todos los recargos pasan de 100 %, así que la barra salía siempre llena.
  it('la del recargo se mide contra el más alto de la lista, y con pérdida queda vacía', () => {
    expect(barraDelRecargo(200, 400)).toBe(50);
    expect(barraDelRecargo(400, 400)).toBe(100);
    expect(barraDelRecargo(50, 80)).toBe(50);
    expect(barraDelRecargo(-20, 400)).toBe(0);
  });

  // Pedido 238: un proveedor con más notas de crédito que gastos representaba -1 % y su barra salía
  // llena, porque un ancho negativo no vale y queda el de antes.
  it('la de Representa también: una parte negativa no dibuja nada', () => {
    expect(anchoDeBarra(-1)).toBe(0);
  });
});
