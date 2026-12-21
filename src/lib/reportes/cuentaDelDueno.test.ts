import { describe, expect, it } from 'vitest';
import {
  avisosDeConfianza,
  deCada100,
  enQueSeFue,
  loQueDebes,
  notaDeLoQueDebes,
  notaDeMesAMes,
  periodoDeLaTendencia,
  textoDeLoQueQuedo,
} from './cuentaDelDueno';

// Balance contesta lo que quiere saber el dueño (Santiago, 2026-11-29, pedido 163).

const categoria = (clave: string, nombre: string, montoCentavos: number) => ({
  clave,
  nombre,
  montoCentavos,
});

describe('deCada100: cuánto de cada $100 vendidos, en centavos', () => {
  it('$6.949.800 de $34.152.900 vendidos son $20,35 de cada $100', () => {
    expect(deCada100(694980000, 3415290000)).toBe(2035);
  });

  it('una pérdida da negativo, y sin ventas no hay cuenta', () => {
    expect(deCada100(-50000, 500000)).toBe(-1000);
    expect(deCada100(100, 0)).toBeNull();
  });
});

describe('enQueSeFue: cada categoría de gasto y lo que quedó, contra lo vendido', () => {
  it('de $10.000 vendidos: sueldos $5.000, mercadería $2.000, alquiler $1.000 y te quedaron $2.000', () => {
    const tramos = enQueSeFue(
      [
        categoria('s', 'Sueldos', 500000),
        categoria('m', 'Mercadería', 200000),
        categoria('a', 'Alquiler', 100000),
      ],
      1000000,
      200000,
    );
    expect(tramos).toEqual([
      {
        clave: 's',
        nombre: 'Sueldos',
        montoCentavos: 500000,
        deCada100: 5000,
        ancho: 50,
        color: '#8b5cf6',
      },
      {
        clave: 'm',
        nombre: 'Mercadería',
        montoCentavos: 200000,
        deCada100: 2000,
        ancho: 20,
        color: '#f97316',
      },
      {
        clave: 'a',
        nombre: 'Alquiler',
        montoCentavos: 100000,
        deCada100: 1000,
        ancho: 10,
        color: '#f43f5e',
      },
      {
        clave: 'te-quedo',
        nombre: 'Te quedó',
        montoCentavos: 200000,
        deCada100: 2000,
        ancho: 20,
        color: '#10b981',
      },
    ]);
  });

  it('van de la que más se llevó a la que menos; de la sexta en adelante, juntas en Otros, en gris', () => {
    const muchas = [1, 2, 3, 4, 5, 6, 7].map((n) => categoria(`c${n}`, `C${n}`, n * 10000));
    const tramos = enQueSeFue(muchas, 1000000, 720000);
    expect(tramos.map((t) => t.nombre)).toEqual([
      'C7',
      'C6',
      'C5',
      'C4',
      'C3',
      'Otros',
      'Te quedó',
    ]);
    expect(tramos[5]).toMatchObject({ montoCentavos: 30000, color: '#cbd5e1' });
  });

  it('Sin clasificar va en gris: no se sabe en qué se fue', () => {
    const tramos = enQueSeFue([categoria('x', 'Sin clasificar', 100000)], 1000000, 900000);
    expect(tramos[0]!.color).toBe('#cbd5e1');
  });

  it('si se gastó más de lo vendido, la barra se mide contra lo gastado y no hay Te quedó', () => {
    const tramos = enQueSeFue([categoria('s', 'Sueldos', 1500000)], 1000000, -500000);
    expect(tramos).toEqual([
      {
        clave: 's',
        nombre: 'Sueldos',
        montoCentavos: 1500000,
        deCada100: 15000,
        ancho: 100,
        color: '#8b5cf6',
      },
    ]);
  });

  it('sin ventas no hay con qué comparar', () => {
    expect(enQueSeFue([categoria('s', 'Sueldos', 100)], 0, null)).toEqual([]);
  });
});

describe('loQueDebes: lo que vence hasta el fin del mes del período y todavía no se pagó', () => {
  const items = [
    { fecha: '2026-11-10', montoCentavos: 10000 },
    { fecha: '2026-11-30', montoCentavos: 20000 },
    { fecha: '2026-12-05', montoCentavos: 40000 },
  ];

  it('en noviembre, hasta el 30/11: dos pagos, uno ya vencido', () => {
    const periodo = { desde: '2026-11-01', hasta: '2026-11-28' };
    expect(loQueDebes(items, periodo, '2026-11-28')).toEqual({
      totalCentavos: 30000,
      cantidad: 2,
      vencidos: 1,
      hasta: '2026-11-30',
    });
  });

  it('un mes que ya pasó cuenta lo que vencía en él y sigue sin pagar', () => {
    const octubre = { desde: '2026-10-01', hasta: '2026-10-31' };
    const viejos = [{ fecha: '2026-10-15', montoCentavos: 5000 }, ...items];
    expect(loQueDebes(viejos, octubre, '2026-11-28')).toEqual({
      totalCentavos: 5000,
      cantidad: 1,
      vencidos: 1,
      hasta: '2026-10-31',
    });
  });
});

describe('avisosDeConfianza: lo que falta cargar para que los números sean reales', () => {
  it('cada cosa que falta, con adónde se resuelve', () => {
    expect(
      avisosDeConfianza({ turnosSinCierre: 2, pagosVencidos: 1, gastosSinClasificar: 3 }),
    ).toEqual([
      {
        texto: '2 turnos sin cierre: lo retirado y lo que faltó en la caja salen de los cierres',
        donde: 'cierres',
      },
      {
        texto: '1 pago vencido sin marcar: si ya lo pagaste, falta en lo gastado',
        donde: 'gastos',
      },
      { texto: '3 gastos sin clasificar: no se sabe en qué se fueron', donde: 'gastos' },
    ]);
  });

  it('en singular y en plural, y si no falta nada, nada', () => {
    const [turno, pagos, gasto] = avisosDeConfianza({
      turnosSinCierre: 1,
      pagosVencidos: 4,
      gastosSinClasificar: 1,
    });
    expect(turno!.texto).toMatch(/^1 turno sin cierre:/);
    expect(pagos!.texto).toBe(
      '4 pagos vencidos sin marcar: si ya los pagaste, faltan en lo gastado',
    );
    expect(gasto!.texto).toBe('1 gasto sin clasificar: no se sabe en qué se fue');
    expect(
      avisosDeConfianza({ turnosSinCierre: 0, pagosVencidos: 0, gastosSinClasificar: 0 }),
    ).toEqual([]);
  });
});

describe('periodoDeLaTendencia: los últimos seis meses hasta el del período', () => {
  it('con un mes, desde el 1 de cinco meses antes', () => {
    expect(periodoDeLaTendencia({ desde: '2026-11-01', hasta: '2026-11-28' })).toEqual({
      desde: '2026-06-01',
      hasta: '2026-11-28',
    });
  });

  it('cruza de año, y un período más largo que seis meses se muestra entero', () => {
    expect(periodoDeLaTendencia({ desde: '2027-02-01', hasta: '2027-02-10' }).desde).toBe(
      '2026-09-01',
    );
    expect(periodoDeLaTendencia({ desde: '2025-01-01', hasta: '2026-11-28' }).desde).toBe(
      '2025-01-01',
    );
  });
});

describe('los textos de la cuenta', () => {
  it('de cada $100 vendidos: lo que quedó, lo que se perdió, o que no se calcula', () => {
    expect(textoDeLoQueQuedo(2035)).toBe('De cada $100 que vendiste, te quedaron $20,35');
    expect(textoDeLoQueQuedo(-1000)).toBe('De cada $100 que vendiste, perdiste $10,00');
    expect(textoDeLoQueQuedo(null)).toBe('Sin gastos cargados, no se calcula');
  });

  it('lo que se debe: cuántos pagos y hasta cuándo, o que no hay nada', () => {
    expect(notaDeLoQueDebes({ cantidad: 8, hasta: '2026-11-30' })).toBe('8 pagos hasta el 30/11');
    expect(notaDeLoQueDebes({ cantidad: 1, hasta: '2026-11-30' })).toBe('1 pago hasta el 30/11');
    expect(notaDeLoQueDebes({ cantidad: 0, hasta: '2026-10-31' })).toBe(
      'Nada que venza hasta el 31/10',
    );
  });
});

// Pedido 243: con un período que termina a mitad de mes, el último mes parecía peor que los demás.
describe('notaDeMesAMes', () => {
  const base = 'Los últimos seis meses hasta el del período: ventas, gastos y lo que quedó.';

  it('avisa que el último mes está cortado', () => {
    const periodo = { desde: '2026-11-01', hasta: '2026-11-15' };
    expect(notaDeMesAMes(periodo, '2026-12-21')).toBe(`${base} Noviembre, solo hasta el 15/11.`);
  });

  it('un mes entero, o el que está en curso, no', () => {
    expect(notaDeMesAMes({ desde: '2026-11-01', hasta: '2026-11-30' }, '2026-12-21')).toBe(base);
    expect(notaDeMesAMes({ desde: '2026-12-01', hasta: '2026-12-21' }, '2026-12-21')).toBe(base);
  });
});
