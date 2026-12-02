import { describe, expect, it } from 'vitest';
import { AYUDAS_DEL_NEGOCIO } from './ayudasDelNegocio';

// Revisión del módulo Menú (Santiago, 2026-11-26, pedido 126).
const textoDe = () => AYUDAS_DEL_NEGOCIO.menu!.temas.flatMap((tema) => tema.puntos).join(' ');

describe('el «Cómo funciona» del Menú', () => {
  it('cuenta que cada forma de venta dice cuánto es y quién la usa', () => {
    const texto = textoDe();
    expect(texto).toContain('¿Cómo se cuenta?');
    expect(texto).toContain('unidades');
    expect(texto).toContain('gramos');
    expect(texto).toContain('Vender');
    expect(texto).toContain('Costos');
  });

  it('cuenta lo que avisa Inicio y suma en el menú de la izquierda', () => {
    expect(textoDe()).toContain('Inicio avisa');
  });
});
