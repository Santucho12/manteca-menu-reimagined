import { describe, expect, it } from 'vitest';
import { edicionParaLaBase, esquemaEdicionDeVenta } from './edicion';

// Editar una venta (Santiago, 2026-11-20, pedido 102): el mismo Vender, con la venta cargada.
const U = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

const edicion = {
  id: U(9),
  motivo: 'Se cobró mal el medio',
  renglones: [{ productoId: U(1), presentacionId: U(2), cantidad: 2, precioCentavos: 300000 }],
  pagos: [{ medio: 'debito' as const, montoCentavos: 600000 }],
};

describe('esquemaEdicionDeVenta', () => {
  it('pide la venta, el motivo y lo mismo que el mostrador', () => {
    expect(esquemaEdicionDeVenta.safeParse(edicion).success).toBe(true);
    expect(
      esquemaEdicionDeVenta.safeParse({ ...edicion, motivo: ' a ' }).error?.issues[0]?.message,
    ).toBe('Escribí el motivo del cambio.');
    expect(esquemaEdicionDeVenta.safeParse({ ...edicion, renglones: [] }).success).toBe(false);
  });
});

describe('edicionParaLaBase', () => {
  it('manda la venta, los datos como el mostrador y el motivo', () => {
    expect(edicionParaLaBase(esquemaEdicionDeVenta.parse({ ...edicion, canalId: U(5) }))).toEqual({
      la_venta: U(9),
      el_motivo: 'Se cobró mal el medio',
      datos: {
        canal_id: U(5),
        renglones: [
          { producto_id: U(1), presentacion_id: U(2), cantidad: 2, precio_centavos: 300000 },
        ],
        pagos: [{ medio: 'debito', monto_centavos: 600000 }],
      },
    });
  });
});

describe('el motivo del precio a mano', () => {
  it('es el que se escribió para el precio, no el de la edición (pedido 239)', () => {
    const [renglon] = edicion.renglones;
    const conPromo = esquemaEdicionDeVenta.parse({
      ...edicion,
      renglones: [{ ...renglon, precioEspecial: 250000 }],
      motivoPrecio: 'Promo de la semana',
    });
    expect(edicionParaLaBase(conPromo).datos).toHaveProperty('motivo_precio', 'Promo de la semana');
    expect(edicionParaLaBase(esquemaEdicionDeVenta.parse(edicion)).datos).not.toHaveProperty(
      'motivo_precio',
    );
  });
});

describe('los avisos al editar', () => {
  it('cada rechazo de la base dice qué pasó', async () => {
    const { mensajeDeEdicion } = await import('./edicion');
    expect(mensajeDeEdicion('PV318')).toBe(
      'Pasó más de una hora desde que se cobró: pedile al encargado o al admin que la edite.',
    );
    expect(mensajeDeEdicion('PV305')).toBe('Esta venta está anulada y ya no se puede cambiar.');
    expect(mensajeDeEdicion('PV310')).toBe(
      'Cambió un precio del menú. Revisá la venta antes de guardar.',
    );
    expect(mensajeDeEdicion('PV313')).toBe('La cantidad es un número entero, desde 1.');
    expect(mensajeDeEdicion('PV316')).toBe('Ese tipo de venta ya no está disponible. Elegí otro.');
    expect(mensajeDeEdicion('PV323')).toBe('El precio a mano no es válido: revisalo.');
    expect(mensajeDeEdicion('PV326')).toBe(
      'Esta venta ya se corrigió desde que la abriste. Volvé a abrirla para ver cómo quedó.',
    );
    expect(mensajeDeEdicion('xx')).toBe('No pudimos guardar los cambios. Probá de nuevo.');
  });
});

describe('eleccionDeLosPagos', () => {
  it('con un pago, ese medio; con dos, los dos y lo del primero escrito', async () => {
    const { eleccionDeLosPagos } = await import('./edicion');
    expect(eleccionDeLosPagos([{ medio: 'qr', monto_centavos: 500000 }])).toMatchObject({
      medio: 'qr',
      dosMedios: false,
    });
    expect(
      eleccionDeLosPagos([
        { medio: 'efectivo', monto_centavos: 500000 },
        { medio: 'debito', monto_centavos: 1300000 },
      ]),
    ).toEqual({
      medio: 'efectivo',
      dosMedios: true,
      segundoMedio: 'debito',
      primeroEscrito: '5.000',
    });
  });

  it('un medio que ya no se ofrece queda sin elegir', async () => {
    const { eleccionDeLosPagos } = await import('./edicion');
    expect(eleccionDeLosPagos([{ medio: 'fuera_de_caja', monto_centavos: 1 }]).medio).toBeNull();
  });
});

describe('puedeEditar', () => {
  const AHORA = new Date('2026-11-20T17:00:00Z');
  const venta = {
    anulado: false,
    origen: 'mostrador' as const,
    cerrada_en: '2026-11-20T16:40:00Z',
  };

  it.each(['encargado', 'admin'] as const)(
    'el %s edita cualquiera, salvo las anuladas y las de Fudo',
    async (rol) => {
      const { puedeEditar } = await import('./edicion');
      expect(puedeEditar({ ...venta, cerrada_en: '2026-10-01T10:00:00Z' }, rol, AHORA)).toBe(true);
      expect(puedeEditar({ ...venta, anulado: true }, rol, AHORA)).toBe(false);
      expect(puedeEditar({ ...venta, origen: 'fudo' }, rol, AHORA)).toBe(false);
    },
  );

  it('Caja, solo durante la hora siguiente a cobrarla (pedido 231)', async () => {
    const { puedeEditar } = await import('./edicion');
    const cobrada = (hora: string) => ({ ...venta, cerrada_en: `2026-11-20T${hora}:00Z` });
    expect(puedeEditar(cobrada('16:01'), 'caja', AHORA)).toBe(true);
    expect(puedeEditar(cobrada('15:59'), 'caja', AHORA)).toBe(false);
    expect(puedeEditar({ ...venta, cerrada_en: null }, 'caja', AHORA)).toBe(false);
    expect(puedeEditar(venta, 'invitado', AHORA)).toBe(false);
  });
});

// Lo mismo que exige ventas_anular en la base: acá decide si se muestra el botón (pedido 231).
describe('puedeAnular', () => {
  const HOY = '2026-11-20';
  const venta = { anulado: false, origen: 'mostrador' as const, fecha: HOY };

  it('Caja, una del mostrador de hoy, antes del cierre de su turno', async () => {
    const { puedeAnular } = await import('./edicion');
    expect(puedeAnular(venta, 'caja', HOY, false)).toBe(true);
    expect(puedeAnular(venta, 'caja', HOY, true)).toBe(false);
    expect(puedeAnular({ ...venta, fecha: '2026-11-19' }, 'caja', HOY, false)).toBe(false);
    expect(puedeAnular({ ...venta, origen: 'manual' }, 'caja', HOY, false)).toBe(false);
    expect(puedeAnular({ ...venta, anulado: true }, 'caja', HOY, false)).toBe(false);
  });

  it.each(['encargado', 'admin'] as const)('el %s, cualquiera que no sea de Fudo', async (rol) => {
    const { puedeAnular } = await import('./edicion');
    expect(puedeAnular({ ...venta, fecha: '2026-10-01' }, rol, HOY, true)).toBe(true);
    expect(puedeAnular({ ...venta, origen: 'manual' }, rol, HOY, true)).toBe(true);
    expect(puedeAnular({ ...venta, origen: 'fudo' }, rol, HOY, false)).toBe(false);
    expect(puedeAnular({ ...venta, anulado: true }, rol, HOY, false)).toBe(false);
  });

  it('nadie más', async () => {
    const { puedeAnular } = await import('./edicion');
    expect(puedeAnular(venta, 'invitado', HOY, false)).toBe(false);
  });
});

describe('destinoAlCobrar', () => {
  it('va a Ventas; con efectivo, lleva el monto para el vuelto', async () => {
    const { destinoAlCobrar } = await import('./edicion');
    expect(destinoAlCobrar(1500000)).toBe('/admin/ventas?vuelto=1500000');
    expect(destinoAlCobrar(null)).toBe('/admin/ventas');
  });

  it('lee el vuelto de la dirección, solo si es un monto entero', async () => {
    const { vueltoDeLaDireccion } = await import('./edicion');
    expect(vueltoDeLaDireccion('1500000')).toBe(1500000);
    expect(vueltoDeLaDireccion('abc')).toBeNull();
    expect(vueltoDeLaDireccion(undefined)).toBeNull();
  });
});

describe('descuentoDeLaVenta', () => {
  const venta = { total_centavos: 1800000, descuento_centavos: 200000, motivo_descuento: 'Promo' };

  it('un monto vuelve como monto, con sus centavos', async () => {
    const { descuentoDeLaVenta } = await import('./edicion');
    const conCentavos = { ...venta, descuento_centavos: 9240, descuento_tipo: 'monto' };
    const escrito = { tipo: 'monto', valor: '92,40', motivo: 'Promo' };
    expect(descuentoDeLaVenta(conCentavos)).toEqual({
      escrito,
      siCambiaLaSuma: escrito,
      sumaCentavos: 1809240,
    });
    expect(descuentoDeLaVenta({ ...venta, descuento_centavos: 0 })).toBeNull();
  });

  it('un porcentaje vuelve como porcentaje, con coma', async () => {
    const { descuentoDeLaVenta } = await import('./edicion');
    const guardado = descuentoDeLaVenta({ ...venta, descuento_porcentaje: 7.5 });
    const escrito = { tipo: 'porcentaje', valor: '7,5', motivo: 'Promo' };
    expect(guardado).toMatchObject({ escrito, siCambiaLaSuma: escrito });
  });

  it('un total final vuelve como total final; si cambian los productos, como monto', async () => {
    const { descuentoDeLaVenta } = await import('./edicion');
    expect(descuentoDeLaVenta({ ...venta, descuento_tipo: 'total' })).toEqual({
      escrito: { tipo: 'total', valor: '18.000', motivo: 'Promo' },
      siCambiaLaSuma: { tipo: 'monto', valor: '2.000', motivo: 'Promo' },
      sumaCentavos: 2000000,
    });
  });
});
