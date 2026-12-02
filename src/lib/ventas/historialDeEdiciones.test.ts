import { describe, expect, it } from 'vitest';
import { edicionesDeLaVenta, type FilaDeAuditoriaDeVenta } from './historialDeEdiciones';

const instante = '2026-11-21T17:46:22.268769+00:00';
const registro = (parte: Partial<FilaDeAuditoriaDeVenta>): FilaDeAuditoriaDeVenta => ({
  fecha: instante,
  persona: 'Santiago',
  motivo: null,
  antes: null,
  despues: null,
  ...parte,
});

// Santiago, 2026-11-21: la ficha de la venta muestra qué se cambió en cada edición.
describe('edicionesDeLaVenta', () => {
  const edicion = [
    registro({
      motivo: 'Se cobró mal',
      antes: {
        total_centavos: 1000000,
        pagos: [{ medio: 'efectivo', monto_centavos: 1000000 }],
        renglones: [{ cantidad: 1, descripcion: 'Carasucia · Docena', subtotal_centavos: 2000000 }],
      },
      despues: {
        total_centavos: 2000000,
        pagos: [{ medio: 'debito', monto_centavos: 2000000 }],
        renglones: [{ cantidad: 1, descripcion: 'Carasucia · Docena', subtotal_centavos: 2000000 }],
      },
    }),
    registro({
      antes: { descuento_centavos: 1000000, motivo_descuento: 'Cliente frecuente' },
      despues: { descuento_centavos: 0, motivo_descuento: null },
    }),
  ];

  it('una edición trae quién, cuándo, el motivo y cada cambio con su antes y su después', () => {
    const [una] = edicionesDeLaVenta(edicion);
    expect(una).toMatchObject({ persona: 'Santiago', motivo: 'Se cobró mal' });
    expect(una!.cambios).toEqual([
      { campo: 'Total', antes: '$10.000,00', despues: '$20.000,00' },
      { campo: 'Cobro', antes: 'Efectivo $10.000,00', despues: 'Tarjeta de débito $20.000,00' },
      { campo: 'Descuento', antes: '$10.000,00 (Cliente frecuente)', despues: 'Sin descuento' },
    ]);
  });

  it('lo que no cambió no aparece, y los renglones distintos se listan', () => {
    const cambiada = registro({
      motivo: 'Faltó una',
      antes: {
        renglones: [{ cantidad: 1, descripcion: 'Flor · Unidad', subtotal_centavos: 300000 }],
      },
      despues: {
        renglones: [{ cantidad: 2, descripcion: 'Flor · Unidad', subtotal_centavos: 600000 }],
      },
    });
    expect(edicionesDeLaVenta([cambiada])[0]!.cambios).toEqual([
      { campo: 'Productos', antes: '1 × Flor · Unidad', despues: '2 × Flor · Unidad' },
    ]);
  });

  it('los cambios sin motivo (sin una edición) no son una edición', () => {
    expect(
      edicionesDeLaVenta([
        registro({ antes: { total_centavos: 1 }, despues: { total_centavos: 2 } }),
      ]),
    ).toEqual([]);
  });

  it('las ediciones más nuevas van primero', () => {
    const vieja = registro({
      fecha: '2026-11-20T10:00:00+00:00',
      motivo: 'a',
      antes: { total_centavos: 1 },
      despues: { total_centavos: 2 },
    });
    const nueva = registro({
      fecha: '2026-11-21T10:00:00+00:00',
      motivo: 'b',
      antes: { total_centavos: 2 },
      despues: { total_centavos: 3 },
    });
    expect(edicionesDeLaVenta([vieja, nueva]).map((e) => e.motivo)).toEqual(['b', 'a']);
  });
});
