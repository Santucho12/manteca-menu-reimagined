import { describe, expect, it } from 'vitest';
import { textoSinConexion } from './aviso';

// Pedido 247: sin internet, el panel dice de cuándo es lo que se ve o desde cuándo no hay conexión.
const AHORA = new Date('2026-12-22T18:00:00Z'); // 15:00 en Argentina

describe('el aviso de sin conexión', () => {
  it('abierta sin internet: de qué hora es lo que se ve', () => {
    const texto = textoSinConexion({
      abiertaSinConexion: true,
      desde: '2026-12-22T14:32:00Z',
      ahora: AHORA,
    });
    expect(texto.titulo).toBe('Sin conexión: lo que ves es de las 11:32.');
  });

  it('de otro día, dice también el día', () => {
    const texto = textoSinConexion({
      abiertaSinConexion: true,
      desde: '2026-12-21T23:10:00Z',
      ahora: AHORA,
    });
    expect(texto.titulo).toBe('Sin conexión: lo que ves es del 21/12 a las 20:10.');
  });

  it('cortada con la pantalla abierta: desde qué hora', () => {
    const texto = textoSinConexion({
      abiertaSinConexion: false,
      desde: '2026-12-22T17:55:00Z',
      ahora: AHORA,
    });
    expect(texto.titulo).toBe('Sin conexión desde las 14:55.');
  });

  it('dice qué se puede hacer mientras tanto', () => {
    const texto = textoSinConexion({
      abiertaSinConexion: false,
      desde: AHORA.toISOString(),
      ahora: AHORA,
    });
    expect(texto.detalle).toBe(
      'Las ventas se cobran igual y se mandan solas cuando vuelve internet. Lo demás se guarda recién con conexión.',
    );
  });
});
