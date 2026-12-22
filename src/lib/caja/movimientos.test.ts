import { describe, expect, it } from 'vitest';
import {
  anotadoYSacado,
  esquemaMovimiento,
  movimientoDeLaBase,
  movimientoParaLaBase,
  notaDelAnotado,
  opcionesDeCategoria,
  renglonesDelTurno,
  textoDelTipo,
  type MovimientoDelTurno,
} from './movimientos';

// Acciones rápidas de la caja (Santiago, 2026-11-21, pedido 105).
const CATEGORIA = '0b7a6c2e-1d3f-4a5b-8c9d-0e1f2a3b4c5d';
const retiro = { tipo: 'retiro', monto: '5.000', detalle: ' Santiago ', categoriaId: '' };

const errorDe = (datos: object) => esquemaMovimiento.safeParse(datos).error?.issues[0];

describe('esquemaMovimiento', () => {
  it('un retiro pasa a la base en centavos y sin categoría', () => {
    expect(movimientoParaLaBase(esquemaMovimiento.parse(retiro))).toEqual({
      tipo: 'retiro',
      monto_centavos: 500000,
      detalle: 'Santiago',
      categoria_id: null,
    });
  });

  it('lleva la hora en que se anotó, para que sin internet quede en ese turno (pedido 248)', () => {
    const anotadoEn = '2026-12-22T15:00:00.000Z';
    const datos = esquemaMovimiento.parse({ ...retiro, anotadoEn });
    expect(movimientoParaLaBase(datos)).toMatchObject({ anotado_en: anotadoEn });
    expect(errorDe({ ...retiro, anotadoEn: 'ayer' })).toBeDefined();
  });

  it('un gasto pide la categoría y la lleva a la base', () => {
    const gasto = { tipo: 'gasto', monto: '1.200', detalle: 'Hielo', categoriaId: '' };
    expect(errorDe(gasto)?.message).toBe('Elegí la categoría.');
    expect(errorDe(gasto)?.path).toEqual(['categoriaId']);
    const conCategoria = esquemaMovimiento.parse({ ...gasto, categoriaId: CATEGORIA });
    expect(movimientoParaLaBase(conCategoria).categoria_id).toBe(CATEGORIA);
  });

  it('cada tipo pide su detalle', () => {
    expect(errorDe({ ...retiro, detalle: '' })?.message).toBe('Escribí quién retiró.');
    expect(errorDe({ ...retiro, tipo: 'ingreso', detalle: '' })?.message).toBe(
      'Escribí de dónde vino.',
    );
    const gasto = { tipo: 'gasto', monto: '100', detalle: ' ', categoriaId: CATEGORIA };
    expect(errorDe(gasto)?.message).toBe('Escribí qué se pagó.');
  });

  it('el monto es mayor que cero y el tipo, uno de los tres', () => {
    expect(esquemaMovimiento.safeParse({ ...retiro, monto: '0' }).success).toBe(false);
    expect(esquemaMovimiento.safeParse({ ...retiro, tipo: 'venta' }).success).toBe(false);
  });

  it('un retiro o un ingreso usan hasta 80 caracteres; un gasto, hasta 200', () => {
    const largo = 'x'.repeat(81);
    expect(errorDe({ ...retiro, detalle: largo })?.message).toBe('Usá hasta 80 caracteres.');
    const gasto = { tipo: 'gasto', monto: '100', detalle: largo, categoriaId: CATEGORIA };
    expect(esquemaMovimiento.safeParse(gasto).success).toBe(true);
    expect(errorDe({ ...gasto, detalle: 'x'.repeat(201) })?.message).toBe(
      'Usá hasta 200 caracteres.',
    );
  });
});

const anotados: MovimientoDelTurno[] = [
  {
    id: 'r1',
    tipo: 'retiro',
    montoCentavos: 500000,
    detalle: 'Santiago',
    categoriaId: null,
    categoria: null,
    persona: 'Santiago',
    hora: '2026-11-21T17:05:00Z',
    puedeAnular: true,
  },
  {
    id: 'i1',
    tipo: 'ingreso',
    montoCentavos: 200000,
    detalle: 'Cambio',
    categoriaId: null,
    categoria: null,
    persona: 'Juan',
    hora: '2026-11-21T15:00:00Z',
    puedeAnular: true,
  },
  {
    id: 'g1',
    tipo: 'gasto',
    montoCentavos: 300000,
    detalle: 'Hielo',
    categoriaId: CATEGORIA,
    categoria: 'Insumos',
    persona: 'Juan',
    hora: '2026-11-21T18:30:00Z',
    puedeAnular: true,
  },
];

describe('anotadoYSacado', () => {
  it('une lo que se sacó al cerrar: primero retiros e ingresos, después gastos, con quién lo anotó', () => {
    const lista = anotadoYSacado(
      [
        { tipo: 'retiro', detalle: 'Juan', monto_centavos: 100000, persona: 'Ana' },
        { tipo: 'ingreso', detalle: 'Cambio', monto_centavos: 200000, persona: 'Ana' },
      ],
      [{ descripcion: 'Bolsas', monto_centavos: 80000, persona: 'Luis' }],
    );
    expect(lista).toEqual([
      { tipo: 'retiro', texto: 'Juan', montoCentavos: 100000, persona: 'Ana' },
      { tipo: 'ingreso', texto: 'Cambio', montoCentavos: 200000, persona: 'Ana' },
      { tipo: 'gasto', texto: 'Bolsas', montoCentavos: 80000, persona: 'Luis' },
    ]);
  });

  it('un gasto sin descripción dice Gasto, y sin persona dice Usuario', () => {
    const [gasto] = anotadoYSacado([], [{ descripcion: null, monto_centavos: 5, persona: null }]);
    expect(gasto).toEqual({ tipo: 'gasto', texto: 'Gasto', montoCentavos: 5, persona: 'Usuario' });
  });

  it('sin nada sacado, la lista queda vacía', () => {
    expect(anotadoYSacado([], [])).toEqual([]);
  });
});

describe('opcionesDeCategoria', () => {
  it('empieza pidiendo que se elija y sigue con las categorías', () => {
    expect(opcionesDeCategoria([{ id: 'a', nombre: 'Insumos' }])).toEqual([
      { valor: '', texto: 'Elegí la categoría' },
      { valor: 'a', texto: 'Insumos' },
    ]);
  });
});

describe('movimientoDeLaBase', () => {
  it('pasa lo que devuelve la base al formato de la pantalla', () => {
    const fila = {
      id: 'g1',
      tipo: 'gasto' as const,
      monto_centavos: 300000,
      detalle: 'Hielo',
      categoria_id: CATEGORIA,
      categoria: 'Insumos',
      persona: 'Juan',
      hora: '2026-11-21T18:30:00Z',
      puede_anular: true,
    };
    expect(movimientoDeLaBase(fila)).toEqual(anotados[2]);
  });
});

describe('renglonesDelTurno', () => {
  it('arma los renglones del cierre con lo anotado y anota todo lo que se vio', () => {
    expect(renglonesDelTurno(anotados)).toEqual({
      retiros: [{ monto: '5.000', quien: 'Santiago', movimientoId: 'r1' }],
      ingresos: [{ monto: '2.000', detalle: 'Cambio', movimientoId: 'i1' }],
      gastos: [{ monto: '3.000', descripcion: 'Hielo', categoriaId: CATEGORIA, gastoId: 'g1' }],
      vistos: ['r1', 'i1', 'g1'],
    });
  });

  it('sin nada anotado, todo vacío', () => {
    expect(renglonesDelTurno([])).toEqual({ retiros: [], ingresos: [], gastos: [], vistos: [] });
  });
});

describe('los textos de lo anotado', () => {
  it('cada tipo con su nombre', () => {
    expect(textoDelTipo('retiro')).toBe('Retiro');
    expect(textoDelTipo('ingreso')).toBe('Ingreso');
    expect(textoDelTipo('gasto')).toBe('Gasto con la caja');
  });

  it('la hora en Argentina y quién lo anotó', () => {
    expect(notaDelAnotado(anotados[0]!)).toBe('14:05 · lo anotó Santiago');
  });
});
