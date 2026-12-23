import { describe, expect, it } from 'vitest';
import { MENSAJES_DE_CAJA, mensajeDe } from './escritura';

// Acciones rápidas de la caja (pedido 105): lo que la base rechaza se le dice a la persona.
describe('mensajeDe', () => {
  it('traduce los códigos de lo anotado en el turno', () => {
    expect(mensajeDe({ code: 'PC313' })).toBe(MENSAJES_DE_CAJA.cajaCerrada);
    expect(mensajeDe({ code: 'PC318' })).toBe(MENSAJES_DE_CAJA.turnoConCierre);
    expect(mensajeDe({ code: 'PC319' })).toBe(MENSAJES_DE_CAJA.loAnotadoCambio);
    expect(mensajeDe({ code: 'PC320' })).toBe(MENSAJES_DE_CAJA.yaAnulado);
    expect(mensajeDe({ code: 'PG201' })).toBe(MENSAJES_DE_CAJA.categoria);
    // Pedido 248: lo anotado sin internet hace más de un día va en el cierre de ese turno.
    expect(mensajeDe({ code: 'PC321' })).toBe(
      'Se anotó sin internet hace más de un día: cargalo en el cierre de ese turno.',
    );
  });

  it('cada mensaje dice qué hacer', () => {
    expect(MENSAJES_DE_CAJA.loAnotadoCambio).toContain('Recargá');
    expect(MENSAJES_DE_CAJA.categoria).toContain('Recargá');
  });

  it('un código que no conoce da el mensaje genérico', () => {
    expect(mensajeDe({ code: 'XX000' })).toBe(MENSAJES_DE_CAJA.generico);
    expect(mensajeDe({})).toBe(MENSAJES_DE_CAJA.generico);
  });
});
