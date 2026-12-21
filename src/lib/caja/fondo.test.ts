import { describe, expect, it } from 'vitest';
import { avisoDelFondo, diferenciaDeFondo, textoDeFondo, totalDeRetiros } from './fondo';

describe('fondo de la caja', () => {
  it('compara el fondo con lo que quedo en el cierre anterior', () => {
    expect(diferenciaDeFondo(1000000, 1500000)).toBe(-500000);
    expect(diferenciaDeFondo(1000000, 1000000)).toBe(0);
    expect(diferenciaDeFondo(1000000, null)).toBeNull();
  });

  it('lo dice en palabras', () => {
    expect(textoDeFondo(-500000)).toBe(
      'Arrancó con $5.000,00 menos de lo que quedó en el cierre anterior.',
    );
    expect(textoDeFondo(120050)).toBe(
      'Arrancó con $1.200,50 más de lo que quedó en el cierre anterior.',
    );
  });

  it('suma los retiros', () => {
    expect(totalDeRetiros([{ monto_centavos: 500000 }, { monto_centavos: 1 }])).toBe(500001);
    expect(totalDeRetiros([])).toBe(0);
  });
});

describe('avisoDelFondo', () => {
  it('no avisa si el fondo viene del cierre de ayer', () => {
    expect(avisoDelFondo('2026-10-27', '2026-10-28')).toBeNull();
  });

  it('no avisa si viene del mediodía del mismo día (pedido 240)', () => {
    expect(avisoDelFondo('2026-10-28', '2026-10-28')).toBeNull();
  });

  it('no avisa si no hay un cierre del que venga', () => {
    expect(avisoDelFondo(null, '2026-10-28')).toBeNull();
  });

  it('dice de que dia viene cuando ayer no se cargo', () => {
    expect(avisoDelFondo('2026-10-19', '2026-10-28')).toBe(
      'Viene del cierre del 19/10/2026: el día anterior no tiene cierre cargado.',
    );
  });
});
