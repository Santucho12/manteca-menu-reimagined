import { describe, expect, it } from 'vitest';
import { contadoAlCargar } from './vistaDelCierre';

// El frente de Caja rehecho desde cero (Santiago, 2026-11-21).
describe('contadoAlCargar', () => {
  it('suma lo que se escribió en cada medio y lo que salió de la caja; lo mal escrito cuenta cero', () => {
    const datos = {
      efectivo: '20.000',
      credito: '19.500',
      debito: '',
      qr: 'abc',
      transferencia: '1.000,50',
      quedaEnCaja: '15.000',
      retiros: [{ monto: '5.000', quien: 'Ana' }],
      gastos: [
        { monto: '1.500', descripcion: 'Hielo' },
        { monto: '', descripcion: '' },
      ],
    };
    expect(contadoAlCargar(datos)).toEqual({
      mediosCentavos: 4050050,
      salidasCentavos: 650000,
      entradasCentavos: 0,
      quedaCentavos: 1500000,
    });
  });

  it('suma aparte lo que entró a la caja (pedido 105)', () => {
    const datos = {
      ...{ efectivo: '', credito: '', debito: '', qr: '', transferencia: '' },
      retiros: [],
      gastos: [],
      ingresos: [{ monto: '2.000' }, { monto: '500' }],
    };
    expect(contadoAlCargar(datos).entradasCentavos).toBe(250000);
  });
});

describe('totalesDelCierre', () => {
  it('suma lo contado, lo esperado y la diferencia de todos los medios', async () => {
    const { totalesDelCierre } = await import('./vistaDelCierre');
    const medios = [
      { declaradoCentavos: 2000000, esperadoCentavos: 2040000, diferenciaCentavos: -40000 },
      { declaradoCentavos: 1950000, esperadoCentavos: 1950000, diferenciaCentavos: 0 },
    ];
    expect(totalesDelCierre(medios)).toEqual({
      contadoCentavos: 3950000,
      esperadoCentavos: 3990000,
      diferenciaCentavos: -40000,
    });
  });
});
