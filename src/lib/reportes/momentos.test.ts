import { describe, expect, it } from 'vitest';
import {
  diaDeLaSemana,
  notaDeLaHora,
  porDiaDeLaSemana,
  porHora,
  porTurnoDeVentas,
  sinHora,
  vecesDeCadaDia,
  type MomentoLeido,
} from './momentos';

// Del lunes 1 al domingo 14 de mayo de 2017: dos de cada día.
const PERIODO = { desde: '2017-05-01', hasta: '2017-05-14' };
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
  it('cuenta cada día de la semana del período, hasta hoy', () => {
    expect(vecesDeCadaDia(PERIODO, '2017-06-01')).toEqual([2, 2, 2, 2, 2, 2, 2]);
    // Hoy martes 9: hubo dos lunes y dos martes, y uno de los demás.
    expect(vecesDeCadaDia(PERIODO, '2017-05-09')).toEqual([2, 2, 1, 1, 1, 1, 1]);
  });
});

describe('porDiaDeLaSemana', () => {
  it('suma cada día y saca el promedio por día, redondeado al centavo', () => {
    const dias = porDiaDeLaSemana(FILAS, PERIODO, '2017-06-01');
    expect(dias[0]).toEqual({
      dia: 1,
      nombre: 'Lunes',
      ventas: 3,
      montoCentavos: 401,
      veces: 2,
      promedioCentavos: 201,
    });
    expect(dias[1]).toMatchObject({ nombre: 'Martes', montoCentavos: 0, promedioCentavos: 0 });
    expect(dias[2]).toMatchObject({ nombre: 'Miércoles', montoCentavos: 50, promedioCentavos: 25 });
    expect(dias.map((d) => d.nombre).at(-1)).toBe('Domingo');
    expect(suma(dias)).toBe(TOTAL);
  });

  it('un día que todavía no llegó no tiene promedio', () => {
    const futuro = porDiaDeLaSemana([], { desde: '2017-05-01', hasta: '2017-05-02' }, '2017-05-01');
    expect(futuro[1]).toMatchObject({ veces: 0, promedioCentavos: null });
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
      },
      { turno: 2, nombre: 'Noche', ventas: 3, montoCentavos: 351, ticketCentavos: 117, parte: 78 },
    ]);
  });
});
