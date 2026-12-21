import { describe, expect, it } from 'vitest';
import type { FormaParaComprar } from './formas';
import {
  enlaceDelPedido,
  formasDelProveedor,
  inicialDeLaCompra,
  opcionesDeFormas,
  precioAlElegir,
  precioPropuesto,
  textoDelPedido,
  totalDeLaCompra,
} from './pantalla';
import { estadoDelPago, estadoEnLaLista } from './pantalla';
import { tonoDeVencimiento } from '../gastos/tablero';

describe('textoDelPedido', () => {
  it('arma el mensaje del pedido y el enlace de WhatsApp del proveedor', () => {
    const texto = textoDelPedido([
      { insumo: 'Harina 000', comoSeCompra: 'Bolsa de 25 kg', cantidad: 2 },
      { insumo: 'Azúcar', comoSeCompra: 'Bolsa de 50 kg', cantidad: 1.5 },
    ]);
    expect(texto).toBe(
      'Hola, te hago un pedido para Manteca:\n- 2 × Harina 000 (Bolsa de 25 kg)\n- 1,5 × Azúcar (Bolsa de 50 kg)\nGracias.',
    );
    expect(enlaceDelPedido('5491123456789', 'Hola')).toBe('https://wa.me/5491123456789?text=Hola');
    expect(enlaceDelPedido(null, 'Hola')).toBeNull();
  });
});

describe('totalDeLaCompra', () => {
  it('suma los renglones y los otros cargos, redondeando cada renglon', () => {
    expect(
      totalDeLaCompra(
        [
          { cantidad: 2, precioCentavos: 3_000_000 },
          { cantidad: 1.5, precioCentavos: 333 },
        ],
        50_000,
      ),
    ).toBe(6_050_500);
  });
});

const forma = (cambios: Partial<FormaParaComprar>): FormaParaComprar => ({
  id: 'f1',
  proveedorId: 'p1',
  insumo: 'Harina 000',
  unidad: 'g',
  comoSeCompra: 'Bolsa de 25 kg',
  contenido: 25000,
  ultimoPrecioCentavos: null,
  referenciaCentavos: 3_200_000,
  ...cambios,
});

describe('las formas de compra en el formulario', () => {
  // Solo lo que se le compra a ese proveedor: se une desde Proveedores (pedido 114).
  it('ofrece solo las que se le compran a ese proveedor', () => {
    const formas = [forma({}), forma({ id: 'f2', proveedorId: 'otro' })];
    expect(formasDelProveedor(formas, 'p1').map((f) => f.id)).toEqual(['f1']);
    expect(formasDelProveedor(formas, '')).toEqual([]);
  });

  it('cada opcion dice el insumo, como se compra y el ultimo precio o la referencia', () => {
    expect(
      opcionesDeFormas([forma({}), forma({ id: 'f2', ultimoPrecioCentavos: 3_000_000 })]),
    ).toEqual([
      { valor: '', texto: 'Elegí qué' },
      { valor: 'f1', texto: 'Harina 000 · Bolsa de 25 kg · referencia $32.000,00' },
      { valor: 'f2', texto: 'Harina 000 · Bolsa de 25 kg · última $30.000,00' },
    ]);
  });

  it('el precio que propone es el ultimo pagado o, si no, la referencia', () => {
    expect(precioPropuesto(forma({ ultimoPrecioCentavos: 3_000_000 }))).toBe('30.000');
    expect(precioPropuesto(forma({}))).toBe('32.000');
    expect(precioPropuesto(forma({ referenciaCentavos: null }))).toBe('');
  });
});

describe('inicialDeLaCompra', () => {
  // Pedido 118: desde Cargar gasto llega con el proveedor y la fecha ya elegidos.
  it('arranca con el proveedor y la fecha que trae', () => {
    const traidos = { proveedorId: 'p1', fecha: '2026-11-20' };
    expect(inicialDeLaCompra('2026-11-25', null, [], traidos)).toMatchObject({
      proveedorId: 'p1',
      fecha: '2026-11-20',
      fechaDePago: '2026-11-20',
    });
  });

  it('vacia, con la fecha de hoy y pagada por transferencia', () => {
    expect(inicialDeLaCompra('2026-11-19', null, [])).toMatchObject({
      compraId: '',
      proveedorId: '',
      fecha: '2026-11-19',
      fechaDePago: '2026-11-19',
      pago: 'pagada',
      medio: 'transferencia',
      renglones: [],
    });
  });

  it('al recibir un pedido, trae sus renglones con lo pedido y el precio propuesto', () => {
    const pedido = {
      id: 'c1',
      proveedorId: 'p1',
      renglonesDeLaCompra: [{ formaId: 'f1', cantidadPedida: 2 }],
    };
    expect(
      inicialDeLaCompra('2026-11-19', pedido, [forma({ ultimoPrecioCentavos: 3_000_000 })]),
    ).toMatchObject({
      compraId: 'c1',
      proveedorId: 'p1',
      renglones: [{ formaId: 'f1', cantidad: '2', precio: '30.000' }],
    });
  });

  it('con la misma forma en dos proveedores, propone el precio del proveedor del pedido', () => {
    const pedido = {
      id: 'c1',
      proveedorId: 'p1',
      renglonesDeLaCompra: [{ formaId: 'f1', cantidadPedida: 1 }],
    };
    const formas = [
      forma({ proveedorId: 'otro', ultimoPrecioCentavos: 9_900_000 }),
      forma({ ultimoPrecioCentavos: 3_000_000 }),
    ];
    expect(inicialDeLaCompra('2026-11-19', pedido, formas).renglones[0]!.precio).toBe('30.000');
  });
});

describe('precioAlElegir', () => {
  const formas = [forma({ ultimoPrecioCentavos: 3_000_000 })];

  it('al elegir que llego propone su precio', () => {
    expect(precioAlElegir(formas, 'f1')).toBe('30.000');
  });

  // Pedido 241: al cambiar de artículo quedaba el precio del anterior.
  it('sin precio conocido lo deja vacio, para escribirlo: el que habia era de otro articulo', () => {
    expect(precioAlElegir([...formas, forma({ id: 'f2', referenciaCentavos: null })], 'f2')).toBe(
      '',
    );
    expect(precioAlElegir(formas, '')).toBe('');
  });
});

// La lista de Compras (pedido 199): el pago de cada compra, como en Próximos pagos.
describe('estadoDelPago', () => {
  const fila = { anulado: false, pagada: false, vencimiento: '2026-12-10' };

  it('pagada, anulada, o cuándo vence', () => {
    expect(estadoDelPago({ ...fila, pagada: true }, '2026-11-30')).toEqual({
      texto: 'Pagada',
      tono: 'bien',
    });
    expect(estadoDelPago({ ...fila, anulado: true }, '2026-11-30')).toEqual({
      texto: 'Anulada',
      tono: 'apagado',
    });
    expect(estadoDelPago(fila, '2026-11-30')).toEqual({
      texto: 'En 10 días',
      tono: tonoDeVencimiento('2026-12-10', '2026-11-30'),
    });
    expect(estadoDelPago(fila, '2026-12-11')).toEqual({ texto: 'Vencido', tono: 'mal' });
  });
});

// Santiago, 2026-12-20 (pedido 237): con «Pagada», daba por saldada una compra que todavía debía.
describe('estadoEnLaLista', () => {
  const pagada = { anulado: false, pagada: true, vencimiento: '2026-12-10', faltan: [] };
  const falta = { montoCentavos: 5_000_000, vencimiento: '2026-12-27' };

  it('si falta pagar algo, dice Pagada en parte, en naranja, como su ficha', () => {
    expect(estadoEnLaLista({ ...pagada, faltan: [falta] }, '2026-11-30')).toEqual({
      texto: 'Pagada en parte',
      tono: 'naranja',
    });
  });

  it('pagada entera, por pagar o anulada, lo mismo que antes', () => {
    expect(estadoEnLaLista(pagada, '2026-11-30').texto).toBe('Pagada');
    expect(estadoEnLaLista({ ...pagada, pagada: false }, '2026-11-30').texto).toBe('En 10 días');
    const anulada = { ...pagada, anulado: true, faltan: [falta] };
    expect(estadoEnLaLista(anulada, '2026-11-30').texto).toBe('Anulada');
  });
});

// Pedido 241: corregida la compra, el mensaje decía lo que llegó y no lo que se pidió.
describe('el mensaje de un pedido que llegó distinto', () => {
  it('dice lo que se pidió, y no nombra lo que vino sin pedirlo', () => {
    const renglon = { insumo: 'Harina', comoSeCompra: 'Bolsa', cantidad: 1 };
    const texto = textoDelPedido([
      { ...renglon, cantidadPedida: 3 },
      { ...renglon, insumo: 'Azúcar', cantidadPedida: null },
      { ...renglon, insumo: 'Sal', cantidadPedida: 0 },
    ]);
    expect(texto).toContain('- 3 × Harina (Bolsa)');
    expect(texto).toContain('- 1 × Azúcar (Bolsa)');
    expect(texto).not.toContain('Sal');
  });
});
