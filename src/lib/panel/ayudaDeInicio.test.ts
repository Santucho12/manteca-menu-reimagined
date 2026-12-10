import { describe, expect, it } from 'vitest';
import { AYUDAS } from './ayudas';

describe('la ayuda de Inicio', () => {
  it('aclara que el balance no es la ganancia (Santiago, 2026-11-20, pedido 102)', () => {
    const texto = AYUDAS.inicio.temas.flatMap((t) => t.puntos).join(' ');
    for (const parte of ['No es la ganancia', 'costo de lo vendido', 'por pagar'])
      expect(texto).toContain(parte);
  });
});

describe('la ayuda de Inicio sigue a la pantalla', () => {
  const texto = AYUDAS.inicio.temas.flatMap((t) => t.puntos).join(' ');

  it('ya no habla del cambio contra el mes anterior: las tarjetas no lo muestran', () => {
    expect(texto).not.toContain('número chico');
    expect(texto).toContain('una línea que dice de dónde sale');
  });

  it('nombra el aviso de los productos debajo del margen mínimo', () => {
    expect(texto).toContain('productos debajo del recargo mínimo');
  });

  it('dice que las etiquetas de la semana se explican al pasar el mouse', () => {
    expect(texto).toContain('Pasando el mouse');
  });
});

describe('la ayuda de Inicio con Para atender al día (2026-11-21)', () => {
  const texto = AYUDAS.inicio.temas.flatMap((t) => t.puntos).join(' ');

  it('nombra los avisos de las ventas de hoy', () => {
    expect(texto).toContain('descuentos grandes');
    expect(texto).toContain('ventas editadas');
  });

  it('nombra los precios bajados a mano y las ventas fuera de lo normal (pedido 104)', () => {
    expect(texto).toContain('por debajo del precio del menú');
    expect(texto).toContain('5 veces o más el ticket promedio');
  });

  it('cuenta Ver todos y que el tacho elimina solo por hoy y en este equipo', () => {
    for (const parte of ['Ver todos', 'por hoy', 'este equipo', 'menú de la izquierda'])
      expect(texto).toContain(parte);
  });

  it('dice hasta cuándo avisa un cierre con diferencia', () => {
    expect(texto).toContain('la última semana');
  });
});
