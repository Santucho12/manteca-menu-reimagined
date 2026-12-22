import { describe, expect, it } from 'vitest';
import type { AccionEnCola } from './colaDeAcciones';
import { AVISO_EN_COLA, tituloDeAccion, tituloDeLaCola } from './textosDeLaCola';

// Pedido 248: lo guardado en el equipo se ve arriba, con qué es y si la base no lo aceptó.
const accion = (rechazo?: string): AccionEnCola => ({
  id: 'a',
  nombre: 'cargarGasto',
  datos: {},
  por: { id: 'u', nombre: 'Caja' },
  guardadaEn: '2026-12-22T15:00:00.000Z',
  rechazo,
});

describe('los textos de lo guardado sin conexión', () => {
  it('cada acción dice qué es', () => {
    expect(tituloDeAccion('cargarGasto')).toBe('Gasto nuevo');
    expect(tituloDeAccion('pagar')).toBe('Pago de un gasto');
    expect(tituloDeAccion('cargarCompras')).toBe('Compra');
    expect(tituloDeAccion('anotarMovimiento')).toBe('Movimiento de la caja');
    expect(tituloDeAccion('guardarCierre')).toBe('Cierre de caja');
    expect(tituloDeAccion('anularVenta')).toBe('Anulación de una venta');
    expect(tituloDeAccion('editarVenta')).toBe('Corrección de una venta');
  });

  it('el título cuenta lo que espera y lo que no se pudo guardar', () => {
    expect(tituloDeLaCola([accion()])).toBe('1 cosa guardada en este equipo espera internet');
    expect(tituloDeLaCola([accion(), accion()])).toBe(
      '2 cosas guardadas en este equipo esperan internet',
    );
    expect(tituloDeLaCola([accion('No.')])).toBe(
      '1 cosa guardada en este equipo no se pudo guardar',
    );
    expect(tituloDeLaCola([accion(), accion('No.')])).toBe(
      '2 cosas guardadas en este equipo: 1 no se pudo guardar',
    );
  });

  it('al guardar sin internet avisa que se manda sola', () => {
    expect(AVISO_EN_COLA).toBe(
      'Sin internet: quedó guardado en este equipo y se manda solo cuando vuelva la conexión.',
    );
  });
});
