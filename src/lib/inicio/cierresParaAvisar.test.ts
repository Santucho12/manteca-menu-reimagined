import { describe, expect, it } from 'vitest';
import { conDiferenciaGrande, conFondoDistinto } from './cierresParaAvisar';

const cierre = (id: string, extra = {}) => ({
  id,
  fecha: '2026-11-20',
  turno: 2 as const,
  persona: 'Ian',
  diferencias: [],
  fondoInicialCentavos: 1_000_000,
  ...extra,
});

describe('conDiferenciaGrande', () => {
  it('deja solo los cierres con un medio que falta o sobra el umbral o más, y solo esos medios', () => {
    const filas = [
      cierre('a', { diferencias: [{ medio: 'efectivo', centavos: -2_500_000 }] }),
      cierre('b', { diferencias: [{ medio: 'qr', centavos: 100_000 }] }),
      cierre('c', {
        diferencias: [
          { medio: 'credito', centavos: 2_000_000 },
          { medio: 'debito', centavos: 50_000 },
        ],
      }),
    ];
    const grandes = conDiferenciaGrande(filas, 2_000_000);
    expect(grandes.map((f) => f.id)).toEqual(['a', 'c']);
    expect(grandes[1]!.diferencias).toEqual([{ medio: 'credito', centavos: 2_000_000 }]);
  });
});

describe('conFondoDistinto', () => {
  it('deja los cierres que arrancaron con otro fondo del que quedó, con la diferencia', () => {
    const filas = [cierre('a'), cierre('b'), cierre('c'), cierre('d')];
    const anteriores = new Map<string, number | null>([
      ['a', 1_000_000],
      ['b', 1_300_000],
      ['c', null],
      ['d', 900_000],
    ]);
    expect(conFondoDistinto(filas, anteriores)).toEqual([
      { id: 'b', fecha: '2026-11-20', turno: 2, persona: 'Ian', diferenciaCentavos: -300_000 },
      { id: 'd', fecha: '2026-11-20', turno: 2, persona: 'Ian', diferenciaCentavos: 100_000 },
    ]);
  });
});

describe('avisosDeCajaDe', () => {
  it('junta las diferencias grandes y los fondos distintos con sus detalles', async () => {
    const { avisosDeCajaDe } = await import('./avisosDeCaja');
    const cierres = [
      cierre('a', {
        fecha: '2026-11-19',
        diferencias: [{ medio: 'efectivo', centavos: -2_500_000 }],
        fondoInicialCentavos: 700_000,
      }),
    ];
    const r = avisosDeCajaDe(cierres, new Map([['a', 1_000_000]]), 2_000_000);
    expect(r.datos.diferenciaGrande).toEqual({
      cantidad: 1,
      desde: '2026-11-19',
      umbralCentavos: 2_000_000,
    });
    expect(r.datos.fondoDistinto.cantidad).toBe(1);
    expect(r.datos.fondoDistinto.detalle).toBe('19/11, de Ian: arrancó con $3.000,00 menos.');
    expect(r.detalles.grande).toBe('19/11, de Ian: Efectivo: faltan $25.000,00.');
  });
});
