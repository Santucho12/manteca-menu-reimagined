import { describe, expect, it } from 'vitest';
import { COLORES_DE_TORTA, coloresDeLasFilas, GRIS_DE_TORTA, rebanadasDelReparto } from './torta';

const fila = (clave: string, texto: string, montoCentavos: number) => ({
  clave,
  texto,
  montoCentavos,
});

describe('rebanadasDelReparto', () => {
  it('cada fila es una tajada, con su color en orden y lo que representa', () => {
    const rebanadas = rebanadasDelReparto([
      fila('efectivo', 'Efectivo', 6000),
      fila('debito', 'Tarjeta de débito', 3000),
      fila('qr', 'QR', 1000),
    ]);
    expect(rebanadas).toEqual([
      {
        clave: 'efectivo',
        nombre: 'Efectivo',
        montoCentavos: 6000,
        porcentaje: 60,
        color: '#10b981',
      },
      {
        clave: 'debito',
        nombre: 'Tarjeta de débito',
        montoCentavos: 3000,
        porcentaje: 30,
        color: COLORES_DE_TORTA[0],
      },
      {
        clave: 'qr',
        nombre: 'QR',
        montoCentavos: 1000,
        porcentaje: 10,
        color: COLORES_DE_TORTA[1],
      },
    ]);
  });

  it('distingue con violeta, naranja, rojo, verde y azul (Santiago, 2026-11-28, pedido 150)', () => {
    expect(COLORES_DE_TORTA).toEqual([
      '#8b5cf6',
      '#f97316',
      '#f43f5e',
      '#10b981',
      '#3b82f6',
      '#c4b5fd',
    ]);
  });

  it('Sin medio y Otro van en gris: no son un medio ni un tipo de venta en especial', () => {
    const rebanadas = rebanadasDelReparto([
      fila('efectivo', 'Efectivo', 900),
      fila('sin_medio', 'Sin medio', 100),
    ]);
    expect(rebanadas.map((r) => r.color)).toEqual(['#10b981', GRIS_DE_TORTA]);
    const tipos = rebanadasDelReparto([fila('t1', 'Local', 900), fila('t2', 'Otro', 100)]);
    expect(tipos[1]!.color).toBe(GRIS_DE_TORTA);
    const sinTipo = rebanadasDelReparto([fila('sin-tipo', 'Sin tipo', 100)]);
    expect(sinTipo[0]!.color).toBe(GRIS_DE_TORTA);
  });

  it('con más de seis, las últimas se juntan en Otros, en gris', () => {
    const filas = [7, 6, 5, 4, 3, 2, 1].map((n) => fila(`f${n}`, `Fila ${n}`, n * 100));
    const rebanadas = rebanadasDelReparto(filas);
    expect(rebanadas).toHaveLength(6);
    expect(rebanadas[5]).toMatchObject({
      clave: 'otros',
      nombre: 'Otros',
      montoCentavos: 300,
      color: GRIS_DE_TORTA,
    });
  });

  it('lo que no sumó nada no es una tajada, y sin total no hay torta', () => {
    expect(rebanadasDelReparto([fila('a', 'A', 500), fila('b', 'B', 0)])).toHaveLength(1);
    expect(rebanadasDelReparto([fila('a', 'A', 0)])).toEqual([]);
  });

  it('lo que representa va con un decimal', () => {
    const rebanadas = rebanadasDelReparto([fila('a', 'A', 2), fila('b', 'B', 1)]);
    expect(rebanadas.map((r) => r.porcentaje)).toEqual([66.7, 33.3]);
  });

  it('Efectivo siempre en verde y Pedidos Ya siempre en rojo; los demás, sin repetir esos', () => {
    const medios = rebanadasDelReparto([
      fila('debito', 'Tarjeta de débito', 500),
      fila('efectivo', 'Efectivo', 400),
      fila('qr', 'QR', 300),
      fila('credito', 'Tarjeta de crédito', 200),
    ]);
    expect(medios.map((r) => r.color)).toEqual(['#8b5cf6', '#10b981', '#f97316', '#f43f5e']);
    const tipos = rebanadasDelReparto([
      fila('t1', 'Local', 900),
      fila('t2', 'PedidosYa', 50),
      fila('t3', 'Cheaf', 20),
    ]);
    expect(tipos.map((r) => r.color)).toEqual(['#8b5cf6', '#f43f5e', '#f97316']);
    expect(rebanadasDelReparto([fila('t9', ' pedidos ya ', 1)])[0]!.color).toBe('#f43f5e');
  });
});

describe('coloresDeLasFilas (Gastos, pedido 158)', () => {
  it('cada fila con un color distinto, en orden, y Sin proveedor y Sin clasificar en gris', () => {
    const filas = [
      { clave: 'p1', texto: 'Molino San Jorge' },
      { clave: 'sin-proveedor', texto: 'Sin proveedor' },
      { clave: 'p2', texto: 'Lácteos del Valle' },
      { clave: 'c9', texto: 'Sin clasificar' },
    ];
    expect(coloresDeLasFilas(filas)).toEqual(['#8b5cf6', GRIS_DE_TORTA, '#f97316', GRIS_DE_TORTA]);
  });

  it('con más de diez, los colores vuelven a empezar', () => {
    const filas = Array.from({ length: 11 }, (_, i) => ({ clave: `f${i}`, texto: `F${i}` }));
    const colores = coloresDeLasFilas(filas);
    expect(colores[10]).toBe(colores[0]);
    expect(new Set(colores.slice(0, 10)).size).toBe(10);
  });
});

describe('en la torta de Gastos (pedido 158)', () => {
  it('Sin clasificar va en gris, como Sin medio', () => {
    const rebanadas = rebanadasDelReparto([
      fila('c1', 'Alquiler', 900),
      fila('c9', 'Sin clasificar', 100),
    ]);
    expect(rebanadas.map((r) => r.color)).toEqual(['#8b5cf6', GRIS_DE_TORTA]);
  });
});
