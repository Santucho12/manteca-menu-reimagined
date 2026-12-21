import { describe, expect, it } from 'vitest';
import { alCambiar, MENSAJES_DE_GASTOS } from './escritura';
import { ayudaDelMonto, ayudaDelMontoDelPago, noSePaga } from './montoDeCompra';
import { seDesactiva } from './pantalla';
import { itemsPorPagar, type Pendiente } from './porPagar';
import { etiquetaDelPagado } from './tablero';

// Lo que encontró la revisión de Gastos (Santiago, 2026-11-28).

const pendiente = (extra: Partial<Pendiente> = {}): Pendiente => ({
  id: 'pp',
  vencimiento: '2026-12-10',
  descripcion: null,
  monto_centavos: 900000,
  medio_de_pago: null,
  recurrente_id: null,
  categoria: 'Mercadería',
  proveedor: 'Molino',
  frecuencia: null,
  ...extra,
});

describe('lo por pagar de una compra', () => {
  const [deCompra] = itemsPorPagar([pendiente({ compra_id: 'c1' })], []);
  const [suelto] = itemsPorPagar([pendiente()], []);

  it('sabe de qué compra es', () => {
    expect(deCompra!.compraId).toBe('c1');
    expect(suelto!.compraId).toBeNull();
  });

  it('el monto sale de la compra y no se cambia en la ventana', () => {
    expect(ayudaDelMontoDelPago(deCompra!)).toBe(
      'Es una compra: el monto sale de ella y no se cambia acá.',
    );
    expect(ayudaDelMontoDelPago(suelto!)).toBe('Si anotás menos, se da por pagado entero.');
  });

  it('No se paga anula la compra entera; lo suelto, solo lo por pagar', () => {
    expect(noSePaga(deCompra!, '2099-12-31')).toEqual({ id: 'c1', deCompra: true });
    expect(noSePaga(suelto!, '2099-12-31')).toEqual({ id: 'pp', deCompra: false });
  });
});

describe('el monto en la ficha de un gasto', () => {
  it('el de una compra con lo que vino no se cambia y dice cómo corregirlo', () => {
    expect(ayudaDelMonto({ deCaja: false, deCompra: true })).toBe(
      'Sale de la compra: para corregirlo, editá la compra.',
    );
    expect(ayudaDelMonto({ deCaja: true, deCompra: false })).toBe(
      'Salió de un cierre: se corrige anulando el cierre.',
    );
    expect(ayudaDelMonto({ deCaja: false, deCompra: false })).toBeUndefined();
  });

  it('el error de la base habla de lo que vino, no de una sección que ya no existe', () => {
    const resultado = alCambiar({ data: null, error: { code: 'PG212' } });
    expect(resultado).toEqual({ ok: false, mensaje: MENSAJES_DE_GASTOS.deUnaCompra });
    expect(MENSAJES_DE_GASTOS.deUnaCompra).not.toContain('Compras');
  });
});

describe('las categorías', () => {
  const categoria = { de_sistema: false, es_mercaderia: false };

  it('la Mercadería y las del sistema no se desactivan', () => {
    expect(seDesactiva(categoria)).toBe(true);
    expect(seDesactiva({ ...categoria, es_mercaderia: true })).toBe(false);
    expect(seDesactiva({ ...categoria, de_sistema: true })).toBe(false);
  });

  it('si la base no deja desactivar la Mercadería, lo dice', () => {
    expect(alCambiar({ data: null, error: { code: 'PG213' } })).toEqual({
      ok: false,
      mensaje: 'La Mercadería no se desactiva: es la de las compras.',
    });
  });
});

describe('lo pagado del mes, arriba de todo', () => {
  it('dice si está filtrado por tipo', () => {
    expect(etiquetaDelPagado('2026-11', null)).toBe('Pagado en noviembre 2026');
    expect(etiquetaDelPagado('2026-11', 'fijos')).toBe('Pagado en noviembre 2026 · solo los fijos');
    expect(etiquetaDelPagado('2026-11', 'caja')).toBe(
      'Pagado en noviembre 2026 · solo los de caja',
    );
    expect(etiquetaDelPagado('2026-11', 'mercaderia')).toBe(
      'Pagado en noviembre 2026 · solo la mercadería',
    );
  });
});
