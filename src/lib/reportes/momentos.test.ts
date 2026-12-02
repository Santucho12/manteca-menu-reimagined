import { describe, expect, it } from 'vitest';
import {
  diaDeLaSemana,
  notaDeLaHora,
  porDiaDeLaSemana,
  porHora,
  porTurnoDeVentas,
  COLOR_DE_LA_NOCHE,
  COLOR_DEL_MEDIODIA,
  horaPico,
  sinHora,
  vecesDeCadaDia,
  type MomentoLeido,
} from './momentos';

// Mayo de 2017: se vendió el lunes 1, el lunes 8 y el miércoles 3; los demás días, nada.
const CON_VENTAS = ['2017-05-01', '2017-05-03', '2017-05-08'];
const FILAS: MomentoLeido[] = [
  { dia_semana: 1, hora: 9, turno: 1, ventas: 1, monto_centavos: 100 },
  { dia_semana: 1, hora: 20, turno: 2, ventas: 2, monto_centavos: 301 },
  { dia_semana: 3, hora: null, turno: 2, ventas: 1, monto_centavos: 50 },
];
const TOTAL = 451;
const suma = (filas: { montoCentavos: number }[]) => filas.reduce((s, f) => s + f.montoCentavos, 0);

describe('diaDeLaSemana', () => {
  it('va de 1 (lunes) a 7 (domingo)', () => {
    expect(['2017-05-01', '2017-05-06', '2017-05-07'].map(diaDeLaSemana)).toEqual([1, 6, 7]);
  });
});

describe('vecesDeCadaDia', () => {
  it('cuenta en cuántos días de cada día de la semana hubo ventas', () => {
    expect(vecesDeCadaDia(CON_VENTAS)).toEqual([2, 0, 1, 0, 0, 0, 0]);
  });

  it('un día repetido cuenta una vez', () => {
    expect(vecesDeCadaDia(['2017-05-01', '2017-05-01'])).toEqual([1, 0, 0, 0, 0, 0, 0]);
  });
});

describe('porDiaDeLaSemana', () => {
  it('saca el promedio por día que vendió, redondeado al centavo', () => {
    const dias = porDiaDeLaSemana(FILAS, CON_VENTAS);
    expect(dias[0]).toEqual({
      dia: 1,
      nombre: 'Lunes',
      ventas: 3,
      montoCentavos: 401,
      veces: 2,
      promedioCentavos: 201,
    });
    // Un solo miércoles con ventas: el promedio es lo de ese día, no la mitad.
    expect(dias[2]).toMatchObject({ nombre: 'Miércoles', montoCentavos: 50, promedioCentavos: 50 });
    expect(dias.map((d) => d.nombre).at(-1)).toBe('Domingo');
    expect(suma(dias)).toBe(TOTAL);
  });

  it('los días sin ventas, o antes de que se cargara nada, no bajan el promedio', () => {
    // Un año entero con solo estos tres días vendidos da lo mismo que el mes.
    expect(porDiaDeLaSemana(FILAS, CON_VENTAS)[0]!.promedioCentavos).toBe(201);
  });

  it('un día de la semana que no vendió nunca no tiene promedio', () => {
    expect(porDiaDeLaSemana(FILAS, CON_VENTAS)[1]).toMatchObject({
      nombre: 'Martes',
      montoCentavos: 0,
      veces: 0,
      promedioCentavos: null,
    });
  });
});

describe('porHora y sinHora', () => {
  it('una fila por hora con ventas; lo que no tiene hora va aparte, y suman el total', () => {
    const horas = porHora(FILAS);
    expect(horas).toEqual([
      { hora: 9, texto: '09 h', ventas: 1, montoCentavos: 100 },
      { hora: 20, texto: '20 h', ventas: 2, montoCentavos: 301 },
    ]);
    expect(sinHora(FILAS)).toEqual({ ventas: 1, montoCentavos: 50 });
    expect(suma(horas) + sinHora(FILAS).montoCentavos).toBe(TOTAL);
  });
});

describe('notaDeLaHora', () => {
  it('dice cuántas ventas no tienen hora, en singular o en plural', () => {
    expect(notaDeLaHora({ ventas: 0 })).toBe('A qué hora se cobró cada venta.');
    expect(notaDeLaHora({ ventas: 1 })).toBe(
      '1 venta cargada otro día que el de su cobro no tiene hora y no está acá.',
    );
    expect(notaDeLaHora({ ventas: 3 })).toBe(
      '3 ventas cargadas otro día que el de su cobro no tienen hora y no están acá.',
    );
  });
});

describe('porTurnoDeVentas', () => {
  it('Mediodía y Noche con su ticket y su parte del total', () => {
    expect(porTurnoDeVentas(FILAS)).toEqual([
      {
        turno: 1,
        nombre: 'Mediodía',
        ventas: 1,
        montoCentavos: 100,
        ticketCentavos: 100,
        parte: 22,
        horaPico: '09 a 10 h',
        color: COLOR_DEL_MEDIODIA,
      },
      {
        turno: 2,
        nombre: 'Noche',
        ventas: 3,
        montoCentavos: 351,
        ticketCentavos: 117,
        parte: 78,
        horaPico: '20 a 21 h',
        color: COLOR_DE_LA_NOCHE,
      },
    ]);
  });

  it('el Mediodía en amarillo y la Noche en violeta, como en el resto del sistema', () => {
    expect([COLOR_DEL_MEDIODIA, COLOR_DE_LA_NOCHE]).toEqual(['#eab308', '#8b5cf6']);
  });
});

describe('horaPico', () => {
  const fila = (hora: number | null, ventas: number, monto: number): MomentoLeido => ({
    dia_semana: 1,
    hora,
    turno: 1,
    ventas,
    monto_centavos: monto,
  });

  it('es la hora con más ventas, sumando todos los días de la semana', () => {
    const filas = [fila(9, 3, 300), fila(10, 2, 900), { ...fila(10, 2, 100), dia_semana: 2 }];
    expect(horaPico(filas)).toBe('10 a 11 h');
  });

  it('con las mismas ventas, la que más vendió en plata; y si no, la más temprana', () => {
    expect(horaPico([fila(9, 2, 100), fila(11, 2, 500)])).toBe('11 a 12 h');
    expect(horaPico([fila(11, 2, 100), fila(9, 2, 100)])).toBe('09 a 10 h');
  });

  it('las 23 terminan a las 00, y sin ventas con hora no hay hora pico', () => {
    expect(horaPico([fila(23, 1, 100)])).toBe('23 a 00 h');
    expect(horaPico([fila(null, 4, 100)])).toBeNull();
    expect(horaPico([])).toBeNull();
  });
});
