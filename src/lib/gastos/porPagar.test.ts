import { describe, expect, it } from 'vitest';
import type { ProximoPago } from './fijos';
import {
  dentroDeLosProximos,
  esElPagoPedido,
  itemsPorPagar,
  pagoInicial,
  tomadosDe,
  type Pendiente,
} from './porPagar';

const pendiente = (id: string, extra: Partial<Pendiente> = {}): Pendiente => ({
  id,
  vencimiento: '2026-10-20',
  descripcion: null,
  monto_centavos: 1000,
  medio_de_pago: null,
  recurrente_id: null,
  categoria: 'Mercadería',
  proveedor: 'Granja El Nido',
  frecuencia: null,
  ...extra,
});

const proximo: ProximoPago = {
  id: 'fijo-a',
  nombre: 'Alquiler del local',
  frecuencia: 'mensual',
  fecha: '2026-11-05',
  montoCentavos: 118000000,
  medio: 'transferencia',
};

describe('itemsPorPagar', () => {
  it('junta lo cargado y los próximos pagos de los fijos, por fecha', () => {
    const items = itemsPorPagar(
      [
        pendiente('luz', {
          vencimiento: '2026-10-30',
          descripcion: 'Luz',
          categoria: 'Servicios',
          proveedor: null,
        }),
        pendiente('huevos', { medio_de_pago: 'tarjeta' }),
      ],
      [proximo],
    );
    expect(items.map((item) => [item.clave, item.fecha])).toEqual([
      ['huevos', '2026-10-20'],
      ['luz', '2026-10-30'],
      ['fijo-a|2026-11-05', '2026-11-05'],
    ]);
    expect(items[0]).toMatchObject({
      porPagarId: 'huevos',
      fijoId: null,
      nombre: 'Mercadería',
      detalle: 'Mercadería · Granja El Nido',
      montoCentavos: 1000,
      medio: 'tarjeta',
    });
    expect(items[1]!.detalle).toBe('Servicios');
  });

  it('lo de un fijo dice cada cuánto y lleva a su fijo; el próximo, sin cargar todavía', () => {
    const delFijo = pendiente('alq-oct', {
      descripcion: 'Alquiler del local',
      recurrente_id: 'fijo-a',
      frecuencia: 'mensual',
      categoria: 'Alquiler',
      proveedor: null,
    });
    const [vencido, siguiente] = itemsPorPagar([delFijo], [proximo]);
    expect(vencido).toMatchObject({
      porPagarId: 'alq-oct',
      fijoId: 'fijo-a',
      detalle: 'Todos los meses',
      frecuencia: 'mensual',
    });
    expect(siguiente).toMatchObject({
      porPagarId: null,
      fijoId: 'fijo-a',
      medio: 'transferencia',
      frecuencia: 'mensual',
    });
    expect(itemsPorPagar([pendiente('luz')], [])[0]!.frecuencia).toBeNull();
  });
});

describe('pagoInicial', () => {
  it('lo cargado se paga por su id; el próximo de un fijo, por el fijo y su vencimiento', () => {
    const [cargado, delFijo] = itemsPorPagar(
      [pendiente('luz', { medio_de_pago: 'tarjeta', monto_centavos: 835025 })],
      [proximo],
    );
    expect(pagoInicial(cargado!, '2026-10-28', 'una-clave')).toEqual({
      porPagarId: 'luz',
      fecha: '2026-10-28',
      monto: '8.350,25',
      medioDePago: 'tarjeta',
      comprobante: '',
      clave: 'una-clave',
    });
    expect(pagoInicial(delFijo!, '2026-10-28', 'una-clave')).toEqual({
      fijoId: 'fijo-a',
      vencimiento: '2026-11-05',
      fecha: '2026-10-28',
      monto: '1.180.000',
      medioDePago: 'transferencia',
      comprobante: '',
      clave: 'una-clave',
    });
  });

  it('sin medio anotado, lo elige quien paga', () => {
    const [sinMedio] = itemsPorPagar([pendiente('flete')], []);
    expect(pagoInicial(sinMedio!, '2026-10-28', 'c').medioDePago).toBe('');
  });
});

describe('el número de factura al pagar (pedido 219)', () => {
  it('viene cargado si lo por pagar ya lo tenía', () => {
    const [conFactura] = itemsPorPagar([pendiente('harina', { comprobante: 'A-0001-123' })], []);
    expect(pagoInicial(conFactura!, '2026-12-10', 'c').comprobante).toBe('A-0001-123');
  });
});

describe('el saldo a favor al pagar (pedido 220)', () => {
  it('lo por pagar de un proveedor con saldo lo ofrece', () => {
    const [conSaldo] = itemsPorPagar([pendiente('harina', { saldo_a_favor: 300_000 })], []);
    expect(conSaldo!.saldoAFavorCentavos).toBe(300_000);
  });

  // Santiago, 2026-12-19 (pedido 233): la nota de crédito de una compra no paga esa misma compra.
  it('lo de su propia nota de crédito va aparte, para decir por qué no se usa', () => {
    const notaPropia = { saldo_a_favor: 0, saldo_de_su_nota: 5_000_000 };
    const [suya, otra] = itemsPorPagar([pendiente('a', notaPropia), pendiente('b')], []);
    expect(suya).toMatchObject({ saldoAFavorCentavos: 0, saldoDeSuNotaCentavos: 5_000_000 });
    expect(otra!.saldoDeSuNotaCentavos).toBe(0);
  });
});

describe('tomadosDe', () => {
  it('cada fijo con la fecha que ya tiene cargada', () => {
    const tomados = tomadosDe([{ recurrente_id: 'fijo-a', vencimiento: '2026-11-05' }]);
    expect(tomados.has('fijo-a|2026-11-05')).toBe(true);
    expect(tomados.has('fijo-a|2026-12-05')).toBe(false);
  });
});

describe('esElPagoPedido', () => {
  const [item] = itemsPorPagar([], [proximo]);

  it('reconoce el pago de un fijo por su id y su vencimiento', () => {
    expect(esElPagoPedido(item!, `${item!.fijoId}|${item!.vencimiento}`)).toBe(true);
  });

  it('con otro vencimiento, otro fijo o nada pedido, no', () => {
    expect(esElPagoPedido(item!, `${item!.fijoId}|2000-01-01`)).toBe(false);
    expect(esElPagoPedido(item!, `otro|${item!.vencimiento}`)).toBe(false);
    expect(esElPagoPedido(item!, undefined)).toBe(false);
  });

  it('reconoce lo anotado a mano por su clave', () => {
    const [anotado] = itemsPorPagar([pendiente('luz')], []);
    expect(esElPagoPedido(anotado!, 'luz')).toBe(true);
    expect(esElPagoPedido(anotado!, 'otra')).toBe(false);
  });
});

describe('dentroDeLosProximos', () => {
  const en = (fecha: string) => ({ fecha });
  const items = [
    en('2026-10-25'),
    en('2026-10-28'),
    en('2026-11-12'),
    en('2026-11-27'),
    en('2026-11-28'),
    en('2027-02-01'),
  ];
  const fechas = (dias: number | null) =>
    dentroDeLosProximos(items, '2026-10-28', dias).map((i) => i.fecha);

  it('deja lo vencido y lo que vence dentro de los dias pedidos', () => {
    expect(fechas(15)).toEqual(['2026-10-25', '2026-10-28', '2026-11-12']);
    expect(fechas(30)).toEqual(['2026-10-25', '2026-10-28', '2026-11-12', '2026-11-27']);
    expect(fechas(365)).toHaveLength(6);
  });

  it('con null deja todo, y sin pedir nada son 30 dias', () => {
    expect(fechas(null)).toHaveLength(6);
    expect(dentroDeLosProximos(items, '2026-10-28')).toHaveLength(4);
  });
});

describe('lo pagado en parte (pedido 227)', () => {
  it('dice cuánto falta y de cuánto era', () => {
    const [item] = itemsPorPagar(
      [pendiente('resto', { monto_centavos: 10_000_000, original_centavos: 15_000_000 })],
      [],
    );
    expect(item!.parcial).toBe('Faltan $100.000,00 de $150.000,00');
    expect(item!.detalle).toBe('Faltan $100.000,00 de $150.000,00 · Mercadería · Granja El Nido');
  });

  it('lo que no se pagó en parte no dice nada', () => {
    const [item] = itemsPorPagar([pendiente('entera')], []);
    expect(item!.parcial).toBeNull();
  });
});
