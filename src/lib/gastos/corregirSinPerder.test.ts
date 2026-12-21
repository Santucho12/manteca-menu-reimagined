import { describe, expect, it } from 'vitest';
import { MENSAJES_DE_GASTOS, mensajeDe } from './escritura';
import { siLoAnulas } from './ficha';
import { proximoYaAnotado } from './fijos';
import { tituloDeNoSePaga } from './montoDeCompra';
import { itemsPorPagar, type Pendiente } from './porPagar';
import { porQueNoCambiaElProveedor } from './proveedor';
import { vistaDelPago, vistasDePorPagar } from './tablero';

// Revisión general de Gastos, Compras y Proveedores (Santiago, 2026-12-21, pedido 241).
const HOY = '2026-12-21';
const pendiente = (id: string, vencimiento: string, extra: Partial<Pendiente> = {}): Pendiente => ({
  id,
  vencimiento,
  descripcion: 'Compra A-1',
  monto_centavos: 1000,
  medio_de_pago: null,
  recurrente_id: null,
  categoria: 'Mercadería',
  proveedor: 'Molino',
  frecuencia: null,
  ...extra,
});

describe('el pago que pide un enlace abre su tabla', () => {
  const vistas = vistasDePorPagar({
    recurrentes: [],
    porPagar: [
      pendiente('pronto', '2026-12-25'),
      pendiente('lejos', '2027-03-01'),
      pendiente('fijo', '2027-04-01', { recurrente_id: 'r', frecuencia: 'anual' }),
    ],
    tomados: new Set(),
    hoy: HOY,
  });

  it('lo de los próximos 30 días, en Por vencer; lo que vence después, donde esté', () => {
    expect(vistaDelPago(vistas, 'pronto')).toBe('por-vencer');
    expect(vistaDelPago(vistas, 'lejos')).toBe('otros');
    expect(vistaDelPago(vistas, 'fijo')).toBe('fijos');
  });

  it('sin enlace, o si ya no está, Por vencer', () => {
    expect(vistaDelPago(vistas, undefined)).toBe('por-vencer');
    expect(vistaDelPago(vistas, 'otro')).toBe('por-vencer');
  });
});

describe('el próximo pago de un fijo que ya se adelantó', () => {
  const fijo = {
    id: 'r',
    primer_vencimiento: '2026-01-10',
    frecuencia: 'mensual' as const,
    generar_desde: null,
  };

  it('dice cuál es el que sigue', () => {
    expect(proximoYaAnotado(fijo, HOY, new Set(['r|2027-01-10']))).toBe(
      'El pago del 10/01/2027 ya está anotado: el que sigue es el del 10/02/2027.',
    );
  });

  it('si no se adelantó, nada', () => {
    expect(proximoYaAnotado(fijo, HOY, new Set(['otro|2027-01-10']))).toBeNull();
  });
});

describe('los textos dicen lo que pasa', () => {
  it('anular el pago de una compra anula la compra entera', () => {
    expect(siLoAnulas(false)).toBe('Si lo anulás, vuelve a Próximos pagos.');
    expect(siLoAnulas(true)).toBe('Si lo anulás, se anula la compra entera, con lo que vino.');
  });

  it('«No se paga» de una compra no repite «la compra de Compra»', () => {
    const [item] = itemsPorPagar([pendiente('a', '2026-12-25', { compra_id: 'c' })], []);
    expect(tituloDeNoSePaga(item!, true)).toBe('No se paga: Compra A-1. Se anula la compra entera');
    expect(tituloDeNoSePaga(item!, false)).toBe('No se paga: Compra A-1');
  });

  it('el proveedor de una compra, o de lo pagado con su saldo, no se cambia', () => {
    expect(porQueNoCambiaElProveedor({ deCompra: true, creditoUsadoCentavos: 0 })).toBe(
      'Es el de la compra: si no era ese, anulala y cargala de nuevo.',
    );
    expect(porQueNoCambiaElProveedor({ deCompra: false, creditoUsadoCentavos: 100 })).toBe(
      'Se pagó con su saldo a favor: si no era ese, anulá el pago.',
    );
    expect(porQueNoCambiaElProveedor({ deCompra: false, creditoUsadoCentavos: 0 })).toBeUndefined();
  });

  it('cada rechazo de la base tiene su mensaje', () => {
    for (const code of ['PG218', 'PG219', 'PG230', 'PG231', 'PG232', 'PG233']) {
      expect(mensajeDe({ code })).not.toBe(MENSAJES_DE_GASTOS.generico);
    }
    expect(mensajeDe({ code: 'PG232' })).toBe(
      'Primero anulá el pago de lo que quedaba: está en Pagados.',
    );
  });
});
