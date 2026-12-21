import { describe, expect, it } from 'vitest';
import {
  avisoAntesDeHora,
  cierreACargar,
  conservarLoContado,
  controlesEnCero,
  destinoDeLaFecha,
  loContadoDe,
  MEDIOS_EN_CERO,
  QUEDA_EN_CERO,
} from './cierreACargar';
import { centavosDeCaja } from './esquemas';
import type { EstadoDelTurno } from './turnos';

const HOY = '2026-11-19';
const estado: EstadoDelTurno = {
  fecha: HOY,
  turno: 1,
  trabado: false,
  motivo: null,
  fechaTrabada: null,
  turnoTrabado: null,
  postergadoHasta: null,
  proximaHora: null,
  horaDeCorte: '16:00',
};

describe('cierreACargar', () => {
  it('sin nada en la dirección, el turno abierto de hoy', () => {
    expect(cierreACargar({}, HOY, { ...estado, turno: 2 })).toEqual({ fecha: HOY, turno: 2 });
  });

  it('con la caja de ayer sin cerrar, ese cierre', () => {
    const deAyer = {
      ...estado,
      motivo: 'ayer' as const,
      fechaTrabada: '2026-11-18',
      turnoTrabado: 2 as const,
    };
    expect(cierreACargar({}, HOY, deAyer)).toEqual({ fecha: '2026-11-18', turno: 2 });
  });

  it('lo que pide la dirección, si es válido', () => {
    expect(cierreACargar({ fecha: '2026-11-10', turno: '1' }, HOY, estado)).toEqual({
      fecha: '2026-11-10',
      turno: 1,
    });
  });

  it('un día futuro, una fecha inválida o un turno raro no valen', () => {
    expect(cierreACargar({ fecha: '2026-11-30', turno: '7' }, HOY, estado)).toEqual({
      fecha: HOY,
      turno: 1,
    });
    expect(cierreACargar({ fecha: 'ayer' }, HOY, estado)).toEqual({ fecha: HOY, turno: 1 });
  });

  it('un día anterior sin turno pedido es el de la noche', () => {
    expect(cierreACargar({ fecha: '2026-11-10' }, HOY, estado)).toEqual({
      fecha: '2026-11-10',
      turno: 2,
    });
  });
});

describe('destinoDeLaFecha', () => {
  it('otra fecha valida y no futura lleva a cargar el cierre de ese dia', () => {
    expect(destinoDeLaFecha('2026-11-18', '2026-11-19', '2026-11-19')).toBe(
      '/admin/caja?fecha=2026-11-18',
    );
  });

  it('la misma fecha, una futura o una a medio escribir no lleva a ningun lado', () => {
    expect(destinoDeLaFecha('2026-11-19', '2026-11-19', '2026-11-19')).toBeNull();
    expect(destinoDeLaFecha('2026-11-20', '2026-11-19', '2026-11-19')).toBeNull();
    expect(destinoDeLaFecha('', '2026-11-19', '2026-11-19')).toBeNull();
  });
});

// Santiago, 2026-11-23: un medio sin ventas no se escribe a mano, ya viene en 0.
describe('los medios de un cierre nuevo', () => {
  it('arrancan en 0, y ese 0 vale cero pesos', () => {
    expect(MEDIOS_EN_CERO).toEqual({
      efectivo: '0',
      credito: '0',
      debito: '0',
      qr: '0',
      transferencia: '0',
    });
    for (const monto of Object.values(MEDIOS_EN_CERO)) expect(centavosDeCaja(monto)).toBe(0);
  });
});

describe('lo demás que se cuenta en un cierre nuevo', () => {
  it('queda en caja arranca en 0', () => {
    expect(QUEDA_EN_CERO).toEqual({ quedaEnCaja: '0' });
  });

  it('lo facturado de cada tipo de venta arranca en 0, sin cantidad', () => {
    expect(controlesEnCero([{ canalId: 'a' }, { canalId: 'b' }])).toEqual([
      { canalId: 'a', total: '0', cantidad: '' },
      { canalId: 'b', total: '0', cantidad: '' },
    ]);
  });
});

// Pedido 240: cambiar el turno o la fecha no borra lo que ya se contó.
describe('conservarLoContado', () => {
  const inicial = {
    fecha: HOY,
    turno: '2' as const,
    fondoInicial: '5.000',
    ...MEDIOS_EN_CERO,
    ...QUEDA_EN_CERO,
    comentario: '',
    retiros: [{ monto: '100', quien: 'Ana', movimientoId: '' }],
    ingresos: [],
    gastos: [],
    vistos: [],
    controles: [],
  };
  const otroTurno = {
    ...inicial,
    turno: '1' as const,
    fondoInicial: '9.000',
    efectivo: '25.000',
    qr: '3.000',
    quedaEnCaja: '8.000',
    comentario: 'Todo bien',
    retiros: [],
  };

  it('pasa los medios, lo que queda y el comentario; el resto es del turno nuevo', () => {
    expect(conservarLoContado(inicial, loContadoDe(otroTurno))).toEqual({
      ...inicial,
      efectivo: '25.000',
      qr: '3.000',
      quedaEnCaja: '8.000',
      comentario: 'Todo bien',
    });
  });

  it('sin nada contado antes, queda como viene', () => {
    expect(conservarLoContado(inicial, null)).toEqual(inicial);
  });
});

// Pedido 240: después del cierre de la noche nadie vende hasta mañana.
describe('avisoAntesDeHora', () => {
  const deNoche = { ...estado, turno: 2 as const, horaDeCorte: '23:00' };
  const abierta = { ...deNoche, proximaHora: '2026-11-20T02:00:00Z' };
  const temprano = new Date('2026-11-19T19:05:00Z');
  const noche = { fecha: HOY, turno: '2' as const };

  it('avisa si todavía falta para la hora de la noche', () => {
    expect(avisoAntesDeHora(noche, abierta, temprano)).toBe('Todavía no son las 23.');
    const yMedia = { ...abierta, horaDeCorte: '23:30' };
    expect(avisoAntesDeHora(noche, yMedia, temprano)).toBe('Todavía no son las 23:30.');
  });

  it('con el mediodía todavía abierto, lo dice sin la hora', () => {
    const mediodia = { ...estado, proximaHora: '2026-11-19T19:30:00Z' };
    expect(avisoAntesDeHora(noche, mediodia, temprano)).toBe(
      'Todavía no llegó la hora del cierre de la noche.',
    );
  });

  it('pasada la hora, en el mediodía o en otro día no pregunta', () => {
    expect(avisoAntesDeHora(noche, abierta, new Date('2026-11-20T02:01:00Z'))).toBeNull();
    expect(avisoAntesDeHora(noche, { ...deNoche, proximaHora: null }, temprano)).toBeNull();
    expect(avisoAntesDeHora({ ...noche, turno: '1' }, abierta, temprano)).toBeNull();
    expect(avisoAntesDeHora({ ...noche, fecha: '2026-11-18' }, abierta, temprano)).toBeNull();
  });
});
