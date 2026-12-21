import { describe, expect, it } from 'vitest';
import {
  cajaPorPersona,
  cierreDelReporte,
  cifrasDeCaja,
  diferenciasDelGrafico,
  enlaceDeLaFila,
  filasDeCaja,
  MAXIMO_DE_DIFERENCIAS,
  detalleDelTurno,
  porTurno,
  textosDelCierre,
  type CierreLeido,
} from './caja';

// Un cierre leído de la base: $10.000 de fondo, todo en cero y $500 de tolerancia.
const leido = (cambios: Partial<CierreLeido> = {}): CierreLeido => ({
  id: 'cierre-1',
  fecha: '2026-10-02',
  turno: 2,
  cargado_por: 'id-ana',
  persona_nombre: 'Ana',
  anulado: false,
  fondo_inicial_centavos: 1000000,
  efectivo_centavos: 1000000,
  credito_centavos: 0,
  debito_centavos: 0,
  qr_centavos: 0,
  transferencia_centavos: 0,
  retiros_centavos: 0,
  gastos_centavos: 0,
  ingresos_centavos: 0,
  ventas_efectivo_centavos: 0,
  ventas_credito_centavos: 0,
  ventas_debito_centavos: 0,
  ventas_qr_centavos: 0,
  ventas_transferencia_centavos: 0,
  tolerancia_centavos: 50000,
  ...cambios,
});

// Faltan $5.000 de efectivo y sobran $5.000 de crédito: sumados dan cero.
const compensado = leido({ ventas_efectivo_centavos: 500000, credito_centavos: 500000 });
// Faltan $300 de efectivo: dentro de la tolerancia de $500.
const chico = leido({ fecha: '2026-10-03', turno: 1, efectivo_centavos: 970000 });

describe('cierreDelReporte', () => {
  it('un medio no compensa a otro: con diferencia, faltante y sobrante por separado', () => {
    expect(cierreDelReporte(compensado)).toMatchObject({
      estado: 'con_diferencia',
      faltanteCentavos: 500000,
      sobranteCentavos: 500000,
      medios: [
        { medio: 'efectivo', diferenciaCentavos: -500000, fuera: true },
        { medio: 'credito', diferenciaCentavos: 500000, fuera: true },
      ],
    });
  });

  it('dentro de la tolerancia cierra, aunque cuente lo que faltó', () => {
    expect(cierreDelReporte(chico)).toMatchObject({
      estado: 'cierra',
      faltanteCentavos: 30000,
      sobranteCentavos: 0,
    });
  });

  // Pedido 240: el mismo criterio que la ficha y Control de cierres.
  it('un tipo de venta controlado que no da también es una diferencia, y se dice cuál', () => {
    const pedidosYa = {
      canalId: 'py',
      tipo: 'Pedidos Ya',
      anotadoCentavos: 900000,
      cargadoCentavos: 800000,
      diferenciaCentavos: 100000,
      cantidadAnotada: null,
      cantidadCargada: 1,
      fuera: true,
    };
    const c = cierreDelReporte(leido(), [pedidosYa]);
    expect(c.estado).toBe('con_diferencia');
    expect(textosDelCierre(c)).toEqual(['Pedidos Ya: faltan cargar $1.000,00']);
    const da = cierreDelReporte(leido(), [{ ...pedidosYa, fuera: false }]);
    expect(textosDelCierre(da)).toEqual(['Cierra']);
  });

  it('lo declarado suma todos los medios; trae quién, retiros, ingresos y gastos', () => {
    const c = cierreDelReporte(
      leido({
        credito_centavos: 200000,
        retiros_centavos: 1,
        ingresos_centavos: 2,
        gastos_centavos: 3,
      }),
    );
    expect(c).toMatchObject({
      personaId: 'id-ana',
      persona: 'Ana',
      declaradoCentavos: 1200000,
      retirosCentavos: 1,
      ingresosCentavos: 2,
      gastosCentavos: 3,
    });
  });
});

describe('textosDelCierre', () => {
  // Una etiqueta por medio: juntas no entraban en la tarjeta del celular (pedido 238).
  it('dice cada medio que no cierra; si cierra, «Cierra»', () => {
    expect(textosDelCierre(cierreDelReporte(compensado))).toEqual([
      'Efectivo: faltan $5.000,00',
      'Tarjeta de crédito: sobran $5.000,00',
    ]);
    expect(textosDelCierre(cierreDelReporte(chico))).toEqual(['Cierra']);
  });
});

describe('detalleDelTurno', () => {
  it('«1 cierre», en singular (pedido 238)', () => {
    expect(detalleDelTurno({ cierres: 1, conDiferencia: 1 })).toBe('1 cierre · 1 con diferencia');
    expect(detalleDelTurno({ cierres: 9, conDiferencia: 0 })).toBe('9 cierres · 0 con diferencia');
  });
});

describe('cifras, turnos y personas', () => {
  const cierres = [compensado, chico].map((c) => cierreDelReporte(c));

  it('cuenta los cierres con diferencia y suma lo que faltó y sobró', () => {
    expect(cifrasDeCaja(cierres)).toEqual({
      cierres: 2,
      conDiferencia: 1,
      faltanteCentavos: 530000,
      sobranteCentavos: 500000,
      retirosCentavos: 0,
      ingresosCentavos: 0,
      gastosCentavos: 0,
    });
  });

  it('separa el Mediodía de la Noche', () => {
    expect(porTurno(cierres)).toEqual([
      {
        turno: 1,
        nombre: 'Mediodía',
        cierres: 1,
        conDiferencia: 0,
        faltanteCentavos: 30000,
        sobranteCentavos: 0,
      },
      {
        turno: 2,
        nombre: 'Noche',
        cierres: 1,
        conDiferencia: 1,
        faltanteCentavos: 500000,
        sobranteCentavos: 500000,
      },
    ]);
  });

  it('suma por quien cargó el cierre', () => {
    const beto = cierreDelReporte(leido({ cargado_por: 'id-beto', persona_nombre: 'Beto' }));
    expect(cajaPorPersona([...cierres, beto])).toEqual(
      new Map([
        [
          'id-ana',
          {
            persona: 'Ana',
            cierres: 2,
            conDiferencia: 1,
            faltanteCentavos: 530000,
            sobranteCentavos: 500000,
          },
        ],
        [
          'id-beto',
          {
            persona: 'Beto',
            cierres: 1,
            conDiferencia: 0,
            faltanteCentavos: 0,
            sobranteCentavos: 0,
          },
        ],
      ]),
    );
  });
});

describe('filasDeCaja', () => {
  it('suma los turnos pendientes y los días que no abrió, del más nuevo al más viejo', () => {
    const filas = filasDeCaja(
      [compensado, chico].map((c) => cierreDelReporte(c)),
      [{ fecha: '2026-10-03', turno: 2 }],
      ['2026-10-05', '2026-10-02'],
    );
    expect(filas.map((f) => [f.fecha, f.turno, f.cierre?.persona ?? null, f.noAbrio])).toEqual([
      ['2026-10-05', null, null, true],
      ['2026-10-03', 2, null, false],
      ['2026-10-03', 1, 'Ana', false],
      ['2026-10-02', 2, 'Ana', false],
    ]);
  });
});

describe('diferenciasDelGrafico', () => {
  it('una barra por cada medio que no cierra, con su día, turno y medio', () => {
    expect(diferenciasDelGrafico([compensado, chico].map((c) => cierreDelReporte(c)))).toEqual([
      { nombre: '02/10 Noche · Efectivo', montoCentavos: -500000 },
      { nombre: '02/10 Noche · Tarjeta de crédito', montoCentavos: 500000 },
    ]);
  });

  it('en un período de más de un año la etiqueta lleva el año', () => {
    const anio = { desde: '2025-11-27', hasta: '2026-11-26' };
    const viejo = cierreDelReporte({ ...compensado, fecha: '2025-11-28', credito_centavos: 0 });
    expect(diferenciasDelGrafico([viejo], anio)).toEqual([
      { nombre: '28/11/25 Noche · Efectivo', montoCentavos: -500000 },
    ]);
  });

  it('con muchas quedan las más grandes, en orden de fecha', () => {
    const dia = (i: number) =>
      `2026-${i < 28 ? '01' : '02'}-${String((i % 28) + 1).padStart(2, '0')}`;
    const faltante = (i: number) => (i % 4 === 0 && i < 36 ? 900000 : 400000);
    const cierres = Array.from({ length: MAXIMO_DE_DIFERENCIAS + 9 }, (_, i) =>
      cierreDelReporte(leido({ fecha: dia(i), efectivo_centavos: 1000000 - faltante(i) })),
    );
    const barras = diferenciasDelGrafico(cierres);
    expect(barras).toHaveLength(MAXIMO_DE_DIFERENCIAS);
    expect(barras.filter((b) => b.montoCentavos === -900000)).toHaveLength(9);
    expect(barras[0]!.nombre).toBe('01/01 Noche · Efectivo');
  });
});

describe('enlaceDeLaFila', () => {
  it('un cierre abre su detalle en Caja, donde se ve por qué no cerró', () => {
    const [fila] = filasDeCaja([cierreDelReporte(compensado)], []);
    expect(enlaceDeLaFila(fila!)).toBe('/admin/caja/cierres/cierre-1');
  });

  it('un turno sin cierre o un día que no abrió no lleva a ningún lado', () => {
    const [fila] = filasDeCaja([], [{ fecha: '2026-10-04', turno: 1 }]);
    expect(enlaceDeLaFila(fila!)).toBeUndefined();
  });
});
