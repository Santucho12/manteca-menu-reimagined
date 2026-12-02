import { describe, expect, it } from 'vitest';
import { filasDelPeriodo } from './tablaDelPeriodo';

const punto = (clave: string, montoCentavos: number, cantidad: number) => ({
  clave,
  montoCentavos,
  cantidad,
});

// Del 7 al 9 de noviembre de 2026: sábado, domingo y lunes. El período vende $6.000 en 4 ventas:
// el ticket del período es $1.500.
const DIAS = [
  punto('2026-11-07', 200000, 1),
  punto('2026-11-08', 400000, 3),
  punto('2026-11-09', 0, 0),
];

describe('filasDelPeriodo', () => {
  it('cada día con su fecha, su día de la semana, sus ventas y su ticket', () => {
    const [sabado, domingo] = filasDelPeriodo(DIAS, 'dia');
    expect(sabado).toMatchObject({
      clave: '2026-11-07',
      texto: '07/11/2026',
      detalle: 'Sábado',
      cantidad: 1,
      montoCentavos: 200000,
      ticketCentavos: 200000,
    });
    expect(domingo).toMatchObject({ detalle: 'Domingo', ticketCentavos: 133333 });
  });

  it('la barra es lo vendido contra el día que más vendió', () => {
    expect(filasDelPeriodo(DIAS, 'dia').map((f) => f.barra)).toEqual([50, 100, 0]);
  });

  it('marca el día que más vendió y los que no vendieron', () => {
    const filas = filasDelPeriodo(DIAS, 'dia');
    expect(filas.map((f) => f.mejor)).toEqual([false, true, false]);
    expect(filas.map((f) => f.sinMovimiento)).toEqual([false, false, true]);
  });

  it('dice si el ticket de cada día quedó arriba del ticket del período', () => {
    // Sábado $2.000 arriba de $1.500; domingo $1.333 abajo; lunes, sin ventas, sin ticket.
    const filas = filasDelPeriodo(DIAS, 'dia');
    expect(filas.map((f) => f.ticketArriba)).toEqual([true, false, false]);
    expect(filas[2]!.ticketCentavos).toBeNull();
  });

  it('por mes, el mes con su nombre y sin día de la semana', () => {
    const [octubre] = filasDelPeriodo([punto('2026-10', 900000, 6)], 'mes');
    expect(octubre).toMatchObject({ texto: 'oct 2026', detalle: null, barra: 100 });
  });

  it('con un solo día que vendió no hay mejor día que marcar', () => {
    const filas = filasDelPeriodo([punto('2026-11-07', 200000, 1)], 'dia');
    expect(filas[0]!.mejor).toBe(false);
  });

  it('sin nada vendido, todas las barras en cero', () => {
    const filas = filasDelPeriodo([punto('2026-11-07', 0, 0)], 'dia');
    expect(filas[0]).toMatchObject({ barra: 0, mejor: false, sinMovimiento: true });
  });
});
