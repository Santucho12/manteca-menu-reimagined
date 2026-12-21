import { describe, expect, it } from 'vitest';
import {
  cambiarDescuento,
  descuentoEnCentavos,
  descuentoParaLaSuma,
  estadoDelDescuento,
  type DescuentoEscrito,
} from './descuento';

// El descuento en el cobro (Santiago, 2026-11-20, pedido 102): por porcentaje o por monto.
describe('descuentoEnCentavos', () => {
  it('por porcentaje, redondeado al centavo', () => {
    expect(descuentoEnCentavos(2000000, { tipo: 'porcentaje', valor: 10 })).toBe(200000);
    expect(descuentoEnCentavos(333333, { tipo: 'porcentaje', valor: 15 })).toBe(50000);
  });

  it('por monto, en pesos', () => {
    expect(descuentoEnCentavos(2000000, { tipo: 'monto', valor: 1500 })).toBe(150000);
  });

  it('nunca más que el total, y sin descuento es cero', () => {
    expect(descuentoEnCentavos(100000, { tipo: 'monto', valor: 5000 })).toBe(100000);
    expect(descuentoEnCentavos(100000, { tipo: 'porcentaje', valor: 150 })).toBe(100000);
    expect(descuentoEnCentavos(100000, null)).toBe(0);
  });
});

describe('el descuento al cobrar', () => {
  it('va a la base con su tipo, su valor y su motivo', async () => {
    const { esquemaVentaDelMostrador, ventaDelMostradorParaLaBase } = await import('./esquemas');
    const venta = esquemaVentaDelMostrador.parse({
      clave: '00000000-0000-4000-8000-000000000001',
      renglones: [
        {
          productoId: '00000000-0000-4000-8000-000000000002',
          presentacionId: '00000000-0000-4000-8000-000000000003',
          cantidad: 1,
          precioCentavos: 100000,
        },
      ],
      pagos: [{ medio: 'efectivo', montoCentavos: 90000 }],
      descuento: { tipo: 'porcentaje', valor: 10, motivo: 'Cliente de siempre' },
    });
    expect(ventaDelMostradorParaLaBase(venta).descuento).toEqual({
      tipo: 'porcentaje',
      valor: 10,
      motivo: 'Cliente de siempre',
    });
  });
});

describe('el total final escrito a mano (pedido 102)', () => {
  it('descuenta la diferencia entre lo que suma y el total escrito', () => {
    expect(descuentoEnCentavos(2000000, { tipo: 'total', valor: 18000 })).toBe(200000);
    expect(descuentoEnCentavos(2000000, { tipo: 'total', valor: 25000 })).toBe(0);
  });
});

describe('el precio de un producto a mano (pedido 102)', () => {
  it('cuenta con el precio escrito y no entra en la docena variada', async () => {
    const { cuentaDeTicket } = await import('./ticket');
    const renglon = {
      productoId: 'p',
      presentacionId: 'u',
      nombre: 'Medialuna',
      presentacion: 'Unidad',
      precioCentavos: 300000,
      categoriaId: 'f',
      unidades: 1,
      compartido: true,
      cantidad: 12,
      precioEspecial: 250000,
    };
    const paquetes = {
      f: [
        { unidades: 12, precioCentavos: 2000000 },
        { unidades: 1, precioCentavos: 300000 },
      ],
    };
    const cuenta = cuentaDeTicket([renglon], paquetes);
    expect(cuenta.totalCentavos).toBe(3000000);
    expect(cuenta.variadas).toEqual([]);
  });
});

describe('cambiarPrecio', () => {
  it('pone el precio a mano y, sin precio, vuelve al del menú', async () => {
    const { cambiarPrecio, claveDe } = await import('./ticket');
    const r = {
      productoId: 'p',
      presentacionId: 'u',
      nombre: 'M',
      presentacion: 'U',
      precioCentavos: 300000,
      cantidad: 1,
    };
    const clave = claveDe(r);
    expect(cambiarPrecio([r], clave, 250000)[0]?.precioEspecial).toBe(250000);
    expect(cambiarPrecio(cambiarPrecio([r], clave, 250000), clave, undefined)[0]).toEqual(r);
  });
});

// Punto 3 de la revisión general (pedido 239): «7,5» no descontaba y «7.5» descontaba 75 %.
describe('con decimales', () => {
  it('el porcentaje lleva hasta dos, redondeado al centavo como en la base', () => {
    expect(descuentoEnCentavos(2000000, { tipo: 'porcentaje', valor: 7.5 })).toBe(150000);
    expect(descuentoEnCentavos(1000, { tipo: 'porcentaje', valor: 0.05 })).toBe(1);
  });

  it('el monto y el total final llevan centavos', () => {
    expect(descuentoEnCentavos(2000000, { tipo: 'monto', valor: 1500.55 })).toBe(150055);
    expect(descuentoEnCentavos(339240, { tipo: 'total', valor: 3300.5 })).toBe(9190);
  });
});

describe('estadoDelDescuento', () => {
  const estado = (cambios: Partial<DescuentoEscrito>, abierto = true) =>
    estadoDelDescuento(
      abierto,
      { tipo: 'porcentaje', valor: '', motivo: 'Cliente', ...cambios },
      2000000,
    );

  it('cerrado no descuenta ni falta nada', () => {
    expect(estado({ valor: '10' }, false)).toEqual({
      descontadoCentavos: 0,
      elegido: null,
      falta: null,
    });
  });

  it.each(['7,5', '7.5'])('%s es siete y medio', (valor) => {
    expect(estado({ valor })).toEqual({
      descontadoCentavos: 150000,
      elegido: { tipo: 'porcentaje', valor: 7.5, motivo: 'Cliente' },
      falta: null,
    });
  });

  it('sin motivo muestra lo que descuenta, pero falta el motivo', () => {
    expect(estado({ valor: '10', motivo: ' a ' })).toEqual({
      descontadoCentavos: 200000,
      elegido: null,
      falta: 'Escribí el motivo del descuento.',
    });
  });

  it.each([
    [{ valor: '' }, 'Escribí el porcentaje del descuento.'],
    [{ valor: '7,555' }, 'El porcentaje va hasta 100, con dos decimales como mucho.'],
    [{ valor: '150' }, 'El porcentaje va hasta 100, con dos decimales como mucho.'],
    [{ valor: '100' }, 'Con ese descuento no queda nada para cobrar.'],
    [{ tipo: 'monto' as const, valor: '' }, 'Escribí el monto del descuento.'],
    [{ tipo: 'monto' as const, valor: '25.000' }, 'Con ese descuento no queda nada para cobrar.'],
    [{ tipo: 'total' as const, valor: '' }, 'Escribí el total final.'],
    [
      { tipo: 'total' as const, valor: '25.000' },
      'El total final tiene que ser menor que $20.000,00.',
    ],
  ])('%o no se aplica y dice por qué', (escrito, falta) => {
    expect(estado(escrito)).toEqual({ descontadoCentavos: 0, elegido: null, falta });
  });

  it('un porcentaje tan chico que no descuenta nada tampoco vale', () => {
    const escrito = { tipo: 'porcentaje' as const, valor: '0,01', motivo: 'Cliente' };
    expect(estadoDelDescuento(true, escrito, 1000).falta).toBe('Con eso no se descuenta nada.');
  });
});

describe('cambiarDescuento', () => {
  it('al pasar de porcentaje a total final se borra el número: 10 % no son $10', () => {
    const escrito = { tipo: 'porcentaje' as const, valor: '10', motivo: 'Promo' };
    expect(cambiarDescuento(escrito, { tipo: 'total' })).toEqual({
      tipo: 'total',
      valor: '',
      motivo: 'Promo',
    });
    expect(cambiarDescuento(escrito, { tipo: 'porcentaje' })).toEqual(escrito);
  });
});

describe('descuentoParaLaSuma', () => {
  const guardado = {
    escrito: { tipo: 'total' as const, valor: '18.000', motivo: 'Promo' },
    siCambiaLaSuma: { tipo: 'monto' as const, valor: '2.000', motivo: 'Promo' },
    sumaCentavos: 2000000,
  };

  it('con los mismos productos vuelve como se hizo', () => {
    expect(descuentoParaLaSuma(guardado, 2000000)).toEqual(guardado.escrito);
  });

  it('si cambian los productos, el total final pasa a ser lo que descontaba', () => {
    expect(descuentoParaLaSuma(guardado, 2300000)).toEqual(guardado.siCambiaLaSuma);
  });

  it('sin descuento guardado arranca vacío', () => {
    expect(descuentoParaLaSuma(null, 100)).toEqual({ tipo: 'porcentaje', valor: '', motivo: '' });
  });
});
