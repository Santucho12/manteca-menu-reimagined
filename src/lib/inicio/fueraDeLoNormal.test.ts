import { describe, expect, it } from 'vitest';
import { avisoDeFueraDeLoNormal, fueraDeLoNormal, ticketPromedio } from './fueraDeLoNormal';

const dias = (cuantos: number, montoCentavos: number, ventas: number) =>
  Array.from({ length: cuantos }, () => ({ monto_centavos: montoCentavos, ventas }));

const venta = (id: string, totalCentavos: number, hora: string | null) => ({
  id,
  totalCentavos,
  hora,
});

describe('las ventas fuera de lo normal (pedido 104)', () => {
  it('el ticket promedio de los últimos 30 días; con menos de 20 ventas no sirve', () => {
    expect(ticketPromedio(dias(10, 400_000, 10))).toBe(40_000);
    expect(ticketPromedio(dias(1, 400_000, 19))).toBeNull();
    expect(ticketPromedio([])).toBeNull();
  });

  it('avisa las ventas de hoy de 5 veces o más el ticket promedio, con cuántas veces', () => {
    const deHoy = [
      venta('a', 480_000, '15:20'),
      venta('b', 199_999, '16:00'),
      venta('c', 200_000, '17:00'),
    ];
    expect(fueraDeLoNormal(deHoy, 40_000)).toEqual([
      { ...venta('a', 480_000, '15:20'), veces: 12 },
      { ...venta('c', 200_000, '17:00'), veces: 5 },
    ]);
  });

  it('sin ticket promedio no avisa nada', () => {
    expect(fueraDeLoNormal([venta('a', 9_999_999, null)], null)).toEqual([]);
  });
});

describe('el aviso de las ventas fuera de lo normal (pedido 104)', () => {
  it('una: dice el monto y cuántas veces el ticket promedio, y lleva a la venta', () => {
    const [aviso] = avisoDeFueraDeLoNormal({
      ventas: [{ ...venta('a', 480_000, '15:20'), veces: 12 }],
      promedioCentavos: 40_000,
    });
    expect(aviso).toMatchObject({
      texto: 'Hoy hubo una venta de $4.800,00, 12 veces el ticket promedio.',
      enlace: '/admin/ventas/a',
      accion: 'Revisar la venta',
      seccion: 'ventas',
      cantidad: 1,
    });
    expect(aviso!.detalle).toBe(
      'El ticket promedio de los últimos 30 días es de $400,00. Revisá que no sea un error de carga.',
    );
  });

  it('varias: las cuenta, dice de cuánto y a qué hora, y lleva a Ventas', () => {
    const ventas = [
      { ...venta('a', 480_000, '15:20'), veces: 12 },
      { ...venta('c', 200_000, null), veces: 5 },
    ];
    const [aviso] = avisoDeFueraDeLoNormal({ ventas, promedioCentavos: 40_000 });
    expect(aviso).toMatchObject({
      texto: 'Hoy hubo 2 ventas de 5 veces o más el ticket promedio.',
      enlace: '/admin/ventas',
      accion: 'Ver ventas',
      cantidad: 2,
    });
    expect(aviso!.detalle).toBe(
      '$4.800,00 a las 15:20 · $2.000,00. El ticket promedio de los últimos 30 días es de $400,00.',
    );
  });

  it('sin ventas así, no hay aviso', () => {
    expect(avisoDeFueraDeLoNormal({ ventas: [], promedioCentavos: 40_000 })).toEqual([]);
    expect(avisoDeFueraDeLoNormal(undefined)).toEqual([]);
  });
});
