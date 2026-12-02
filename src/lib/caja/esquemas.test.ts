import { describe, expect, it } from 'vitest';
import {
  centavosDeCaja,
  cierreParaLaBase,
  esquemaCierre,
  esquemaEdicion,
  type DatosDeCierre,
} from './esquemas';

const IDENTIFICADOR = '6f1c1e0a-2b1d-4c1e-9a6b-1f2e3d4c5b6a';
const CATEGORIA = '0b7a6c2e-1d3f-4a5b-8c9d-0e1f2a3b4c5d';
const ANOTADO = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';

const datos: DatosDeCierre = {
  fecha: '2026-10-08',
  turno: '1',
  fondoInicial: '10.000',
  efectivo: '25.000,50',
  credito: '3.000',
  debito: '',
  qr: '0',
  transferencia: '1.500',
  quedaEnCaja: '10.000',
  comentario: '  ',
  retiros: [{ monto: '5.000', quien: ' Dueño ', movimientoId: '' }],
  ingresos: [],
  gastos: [{ monto: '1.200', descripcion: 'Hielo', categoriaId: CATEGORIA, gastoId: '' }],
  vistos: [],
  controles: [],
};

describe('centavosDeCaja', () => {
  it.each([
    ['', 0],
    ['0', 0],
    ['0,00', 0],
    ['1.234,50', 123450],
  ])('"%s" son %i centavos', (texto, centavos) => {
    expect(centavosDeCaja(texto)).toBe(centavos);
  });

  it.each(['-5', '12,345', 'abc'])('rechaza "%s"', (texto) => {
    expect(centavosDeCaja(texto)).toBeUndefined();
  });
});

describe('esquemaCierre', () => {
  it('pasa a la base en centavos, con los medios vacios en cero', () => {
    expect(cierreParaLaBase(esquemaCierre.parse(datos))).toEqual({
      fecha: '2026-10-08',
      turno: 1,
      fondo_inicial_centavos: 1000000,
      efectivo_centavos: 2500050,
      credito_centavos: 300000,
      debito_centavos: 0,
      qr_centavos: 0,
      transferencia_centavos: 150000,
      queda_en_caja_centavos: 1000000,
      comentario: null,
      retiros: [{ monto_centavos: 500000, quien: 'Dueño', movimiento_id: null }],
      ingresos: [],
      gastos: [
        { monto_centavos: 120000, descripcion: 'Hielo', categoria_id: CATEGORIA, gasto_id: null },
      ],
      vistos: [],
      controles: [],
    });
  });

  it('pide el efectivo contado y lo que queda en la caja', () => {
    const sinEfectivo = esquemaCierre.safeParse({ ...datos, efectivo: '' });
    expect(sinEfectivo.error?.issues[0]?.message).toBe('Escribí cuánto efectivo hay en la caja.');
    expect(esquemaCierre.safeParse({ ...datos, quedaEnCaja: '' }).success).toBe(false);
  });

  // Santiago, 2026-11-23: dejar más de lo contado es un ingreso después de contar; se avisa, no se frena.
  it('deja que quede en la caja mas efectivo del que se conto', () => {
    expect(esquemaCierre.safeParse({ ...datos, quedaEnCaja: '250.000' }).success).toBe(true);
    expect(
      esquemaEdicion.safeParse({ ...datos, id: IDENTIFICADOR, quedaEnCaja: '250.000' }).success,
    ).toBe(true);
  });

  it('un retiro pide monto y quien; un gasto, monto y descripcion', () => {
    expect(
      esquemaCierre.safeParse({ ...datos, retiros: [{ monto: '0', quien: 'Dueño' }] }).success,
    ).toBe(false);
    expect(
      esquemaCierre.safeParse({ ...datos, retiros: [{ monto: '100', quien: '' }] }).success,
    ).toBe(false);
    expect(
      esquemaCierre.safeParse({
        ...datos,
        gastos: [{ monto: '100', descripcion: '', categoriaId: CATEGORIA, gastoId: '' }],
      }).success,
    ).toBe(false);
  });
});

// Acciones rápidas de la caja (pedido 105): lo anotado en el turno viene cargado en el cierre.
describe('lo que entró y lo anotado en el turno', () => {
  const gasto = { monto: '100', descripcion: 'Hielo', categoriaId: CATEGORIA, gastoId: '' };

  it('un gasto pide su categoría', () => {
    const sin = esquemaCierre.safeParse({ ...datos, gastos: [{ ...gasto, categoriaId: '' }] });
    expect(sin.error?.issues[0]?.message).toBe('Elegí la categoría.');
  });

  it('un ingreso pide monto y de dónde vino, y pasa a la base en centavos', () => {
    const ingreso = { monto: '2.000', detalle: ' Cambio del banco ', movimientoId: '' };
    const base = cierreParaLaBase(esquemaCierre.parse({ ...datos, ingresos: [ingreso] }));
    expect(base.ingresos).toEqual([
      { monto_centavos: 200000, detalle: 'Cambio del banco', movimiento_id: null },
    ]);
    const sinDetalle = esquemaCierre.safeParse({
      ...datos,
      ingresos: [{ ...ingreso, detalle: '' }],
    });
    expect(sinDetalle.error?.issues[0]?.message).toBe('Escribí de dónde vino.');
  });

  it('lo anotado lleva su id a la base, con lo que se vio al cargar', () => {
    const base = cierreParaLaBase(
      esquemaCierre.parse({
        ...datos,
        retiros: [{ monto: '5.000', quien: 'Dueño', movimientoId: ANOTADO }],
        gastos: [{ ...gasto, gastoId: IDENTIFICADOR }],
        vistos: [ANOTADO, IDENTIFICADOR],
      }),
    );
    expect(base.retiros[0]?.movimiento_id).toBe(ANOTADO);
    expect(base.gastos[0]?.gasto_id).toBe(IDENTIFICADOR);
    expect(base.vistos).toEqual([ANOTADO, IDENTIFICADOR]);
  });

  it('un id mal escrito no pasa', () => {
    const roto = { ...datos, retiros: [{ monto: '5.000', quien: 'Dueño', movimientoId: 'x' }] };
    expect(esquemaCierre.safeParse(roto).success).toBe(false);
  });

  it('una fecha imposible no pasa', () => {
    expect(esquemaCierre.safeParse({ ...datos, fecha: '2026-02-30' }).success).toBe(false);
  });
});

describe('esquemaEdicion', () => {
  it('pide el id del cierre', () => {
    expect(esquemaEdicion.safeParse(datos).success).toBe(false);
    const id = '6f1c1e0a-2b1d-4c1e-9a6b-1f2e3d4c5b6a';
    expect(esquemaEdicion.safeParse({ ...datos, id }).success).toBe(true);
  });
});

describe('el turno del cierre', () => {
  it('es el mediodía (1) o la noche (2)', () => {
    expect(esquemaCierre.safeParse({ ...datos, turno: '2' }).success).toBe(true);
    expect(esquemaCierre.safeParse({ ...datos, turno: '3' }).error?.issues[0]?.message).toBe(
      'Elegí el turno.',
    );
  });
});

describe('los controles por tipo (pedido 99)', () => {
  const PY = '7a2d2f1b-3c2e-4d2f-8b7c-2a3b4c5d6e7f';

  it('pasan a la base en centavos, con la cantidad opcional', () => {
    const conControles = {
      ...datos,
      controles: [
        { canalId: PY, total: '100.000', cantidad: '3' },
        { canalId: IDENTIFICADOR, total: '0', cantidad: '' },
      ],
    };
    expect(cierreParaLaBase(esquemaCierre.parse(conControles)).controles).toEqual([
      { canal_id: PY, total_centavos: 10000000, cantidad: 3 },
      { canal_id: IDENTIFICADOR, total_centavos: 0, cantidad: null },
    ]);
  });

  it('el total es obligatorio y la cantidad, un entero', () => {
    const sinTotal = { ...datos, controles: [{ canalId: PY, total: '', cantidad: '' }] };
    expect(esquemaCierre.safeParse(sinTotal).success).toBe(false);
    const malContado = { ...datos, controles: [{ canalId: PY, total: '10', cantidad: '1,5' }] };
    expect(esquemaCierre.safeParse(malContado).success).toBe(false);
  });

  it('la cantidad lleva los puntos de miles que se ponen solos (pedido 165)', () => {
    const conPuntos = { ...datos, controles: [{ canalId: PY, total: '10', cantidad: '1.312' }] };
    expect(cierreParaLaBase(esquemaCierre.parse(conPuntos)).controles[0]!.cantidad).toBe(1312);
  });

  it('la cantidad ya no se pide al cargar el cierre: sin ella, va vacía (pedido 166)', () => {
    const soloElTotal = { ...datos, controles: [{ canalId: PY, total: '1.312.000' }] };
    expect(cierreParaLaBase(esquemaCierre.parse(soloElTotal)).controles).toEqual([
      { canal_id: PY, total_centavos: 131200000, cantidad: null },
    ]);
  });

  it('sin controles, la lista va vacía', () => {
    expect(cierreParaLaBase(esquemaCierre.parse(datos)).controles).toEqual([]);
  });
});
