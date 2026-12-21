import { describe, expect, it } from 'vitest';
import {
  detalleDeCierres,
  detalleDeFondos,
  detalleDeGastos,
  detalleDePagos,
  detalleDePendientes,
  detalleDeVentas,
} from './detallesDeAvisos';

// Santiago, 2026-11-21: el detalle de «Para atender» dice qué y cuánto, no solo dónde mirar.
describe('detalles de los avisos', () => {
  it('cierres: día, quién cargó y de cuánto es la diferencia, y cuántos más', () => {
    const fila = (fecha: string, persona: string, centavos: number) => ({
      fecha,
      persona,
      diferencias: [{ medio: 'efectivo' as const, centavos }],
    });
    expect(detalleDeCierres([fila('2026-11-20', 'Ana', -500000)])).toBe(
      '20/11, de Ana: Efectivo: faltan $5.000,00.',
    );
    const tres = [
      fila('2026-11-18', 'A', 100),
      fila('2026-11-19', 'B', 100),
      fila('2026-11-20', 'C', 100),
    ];
    expect(detalleDeCierres(tres)).toContain('y 1 más');
  });

  // Pedido 240: un cierre puede no dar solo por un tipo de venta.
  it('cierres: dice también el tipo de venta que no dio', () => {
    const controles = [
      {
        canalId: 'py',
        tipo: 'Pedidos Ya',
        anotadoCentavos: 300000,
        cargadoCentavos: 100000,
        diferenciaCentavos: 200000,
        cantidadAnotada: null,
        cantidadCargada: 1,
        fuera: true,
      },
    ];
    const fila = { fecha: '2026-11-20', persona: 'Ana', diferencias: [], controles };
    expect(detalleDeCierres([fila])).toBe('20/11, de Ana: Pedidos Ya: faltan cargar $2.000,00.');
  });

  it('gastos: lo que suman y desde cuándo', () => {
    expect(detalleDeGastos(1250000, '2026-11-20')).toBe(
      'Suman $12.500,00. El más viejo es del 20/11.',
    );
  });

  it('pagos: los vencidos con su monto y desde cuándo', () => {
    const items = [
      { nombre: 'Alquiler', fecha: '2026-11-15', montoCentavos: 8500000 },
      { nombre: 'Luz', fecha: '2026-11-25', montoCentavos: 100000 },
    ];
    expect(detalleDePagos(items, '2026-11-21')).toBe('Alquiler: $85.000,00, venció el 15/11.');
  });

  it('ventas: lo descontado y los motivos de lo editado', () => {
    expect(
      detalleDeVentas({ descontadoCentavos: 1000000, motivos: ['Se corrigió el medio'] }),
    ).toEqual({
      descuentos: 'Se descontó $10.000,00 en total.',
      editadas: 'Motivo: «Se corrigió el medio».',
    });
  });

  it('usuarios: quiénes esperan un rol', () => {
    expect(detalleDePendientes(['Lucía Gómez', 'Juan', 'Ana'])).toBe('Lucía Gómez, Juan y 1 más.');
    expect(detalleDePendientes(['Lucía Gómez'])).toBe('Lucía Gómez.');
  });
});

describe('detalleDeFondos', () => {
  it('dice de cada cierre con otro fondo el día, quién y cuánto de más o de menos', () => {
    const filas = [
      { fecha: '2026-11-20', persona: 'Ian', diferenciaCentavos: -300_000 },
      { fecha: '2026-11-21', persona: 'Ana', diferenciaCentavos: 150_000 },
      { fecha: '2026-11-22', persona: 'Lu', diferenciaCentavos: 100_000 },
    ];
    expect(detalleDeFondos(filas)).toBe(
      '20/11, de Ian: arrancó con $3.000,00 menos. 21/11, de Ana: arrancó con $1.500,00 más. y 1 más',
    );
  });
});
