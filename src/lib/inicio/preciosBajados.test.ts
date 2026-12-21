import { describe, expect, it } from 'vitest';
import { avisosDeInicio, type DatosDeAvisos } from './avisos';
import { avisoDePreciosBajados, preciosBajados, preciosDelMenu } from './preciosBajados';

const renglon = (descripcion: string, precioCentavos: number, productoId = 'p1') => ({
  ventaId: 'v1',
  productoId,
  presentacionId: 'f1',
  descripcion,
  precioCentavos,
  motivo: 'promo',
});

const bajado = (ventaId: string) => ({
  ventaId,
  descripcion: 'Medialuna',
  cobradoCentavos: 50_000,
  menuCentavos: 80_000,
  motivo: 'promo',
});

const MENU = new Map([['p1|f1', 80_000]]);

describe('los precios bajados a mano (pedido 104)', () => {
  it('encuentra lo cobrado por debajo del precio que tiene hoy el menú', () => {
    expect(preciosBajados([renglon('Medialuna', 50_000)], MENU)).toEqual([bajado('v1')]);
  });

  it('deja pasar lo cobrado igual o más caro, como Pedidos Ya, y lo que ya no está en el menú', () => {
    const renglones = [renglon('A', 80_000), renglon('B', 95_000), renglon('C', 10_000, 'otro')];
    expect(preciosBajados(renglones, MENU)).toEqual([]);
  });

  // Las surtidas no tienen producto: valían $0 para el aviso (pedido 239).
  it('compara con el precio que tenía el menú al cobrar, si quedó guardado', () => {
    const surtida = { ...renglon('Facturas surtidas', 90_000), productoId: null };
    expect(preciosBajados([{ ...surtida, menuCentavos: 100_000 }], MENU)).toMatchObject([
      { cobradoCentavos: 90_000, menuCentavos: 100_000 },
    ]);
    expect(preciosBajados([{ ...renglon('A', 70_000), menuCentavos: 70_000 }], MENU)).toEqual([]);
  });

  it('arma el menú con el precio de cada producto en cada forma', () => {
    const catalogo = [
      {
        productos: [
          { formas: [{ productoId: 'p1', presentacionId: 'f1', precioCentavos: 80_000 }] },
        ],
      },
    ];
    expect(preciosDelMenu(catalogo).get('p1|f1')).toBe(80_000);
  });
});

describe('el aviso de los precios bajados a mano (pedido 104)', () => {
  it('uno: dice cuál, a cuánto, en vez de cuánto y por qué, y lleva a la venta', () => {
    const [aviso] = avisoDePreciosBajados([bajado('v1')]);
    expect(aviso).toMatchObject({
      texto: 'Hoy se cobró 1 producto por debajo del precio del menú.',
      enlace: '/admin/ventas/v1',
      accion: 'Ver la venta',
      seccion: 'ventas',
      cantidad: 1,
    });
    expect(aviso!.detalle).toBe('Medialuna: $500,00 en vez de $800,00 (promo).');
  });

  it('varios: los cuenta, muestra los dos primeros y lleva a Ventas', () => {
    const [aviso] = avisoDePreciosBajados([bajado('v1'), bajado('v2'), bajado('v3')]);
    expect(aviso).toMatchObject({
      texto: 'Hoy se cobraron 3 productos por debajo del precio del menú.',
      enlace: '/admin/ventas',
      accion: 'Ver ventas',
      cantidad: 3,
    });
    expect(aviso!.detalle).toContain('y 1 más');
  });

  it('sin ninguno, no hay aviso', () => {
    expect(avisoDePreciosBajados([])).toEqual([]);
    expect(avisoDePreciosBajados(undefined)).toEqual([]);
  });
});

describe('Inicio suma los avisos nuevos de ventas a Para atender (pedido 104)', () => {
  const NADA: DatosDeAvisos = {
    conDiferencia: { cantidad: 0, desde: null },
    ayerSinCierre: null,
    pendientes: 0,
    sinClasificar: { cantidad: 0, desde: null, categoriaId: null },
  };

  it('los precios bajados y las ventas fuera de lo normal, en Ventas de hoy', () => {
    const avisos = avisosDeInicio({
      ...NADA,
      preciosBajados: [bajado('v1')],
      fueraDeLoNormal: {
        ventas: [{ id: 'a', totalCentavos: 480_000, hora: '15:20', veces: 12 }],
        promedioCentavos: 40_000,
      },
    });
    expect(avisos.map((a) => [a.texto, a.seccion])).toEqual([
      ['Hoy se cobró 1 producto por debajo del precio del menú.', 'ventas'],
      ['Hoy hubo una venta de $4.800,00, 12 veces el ticket promedio.', 'ventas'],
    ]);
  });
});
