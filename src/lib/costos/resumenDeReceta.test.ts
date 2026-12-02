import { describe, expect, it } from 'vitest';
import {
  detalleDelProducto,
  recetaPorTamano,
  resumenDeReceta,
  titulosDeLaReceta,
} from './resumenDeReceta';

const renglon = (nombre: string, cantidad: number, unidad: 'g' | 'ml' | 'unidad') => ({
  insumoId: nombre,
  nombre,
  unidad,
  cantidad,
  costoPorUnidad: null,
  aporte: null,
  activoElInsumo: true,
});

// Las recetas por tamaño se ven, para entender de dónde sale el costo (Santiago, 2026-11-28).
describe('resumenDeReceta', () => {
  it('dice qué lleva, con su cantidad y su unidad', () => {
    const receta = {
      id: 'r',
      rinde: 1,
      desperdicio: 0,
      renglones: [renglon('Café en grano', 14, 'g'), renglon('Leche entera', 120, 'ml')],
    };
    expect(resumenDeReceta(receta)).toBe('14 g de Café en grano · 120 ml de Leche entera');
  });

  it('las unidades y los decimales se leen como en el resto del panel', () => {
    const receta = {
      id: 'r',
      rinde: 1,
      desperdicio: 0,
      renglones: [renglon('Huevos', 1.5, 'unidad')],
    };
    expect(resumenDeReceta(receta)).toBe('1,5 de Huevos');
  });

  it('sin insumos lo dice', () => {
    expect(resumenDeReceta({ id: 'r', rinde: 1, desperdicio: 0, renglones: [] })).toBe(
      'Sin materia prima cargada',
    );
  });
});

describe('recetaPorTamano (Santiago, 2026-11-28)', () => {
  const producto = (formas: { unidades: number | null; gramos: number | null }[]) => ({
    producto: {
      presentaciones: formas.map((m, i) => ({ presentacionId: `f${i}`, ...m })),
    },
    presentaciones: formas.map((_, i) => ({ id: `f${i}`, nombre: `F${i}`, propia: null })),
  });

  it('va por tamaño si una forma no se cuenta en unidades ni gramos, como el café', () => {
    expect(recetaPorTamano(producto([{ unidades: null, gramos: null }]))).toBe(true);
  });

  it('una sola receta si todas las formas salen de la del producto', () => {
    expect(
      recetaPorTamano(
        producto([
          { unidades: 12, gramos: null },
          { unidades: 1, gramos: null },
        ]),
      ),
    ).toBe(false);
  });

  it('va por tamaño si ya hay una receta propia cargada', () => {
    const conPropia = producto([{ unidades: 12, gramos: null }]);
    conPropia.presentaciones[0]!.propia = {
      id: 'r',
      rinde: 1,
      desperdicio: 0,
      renglones: [],
    } as never;
    expect(recetaPorTamano(conPropia)).toBe(true);
  });
});

describe('una categoría que mezcla unidad y peso (revisión de Costos, 2026-11-28)', () => {
  it('va por tamaño: la forma por peso necesita su propia receta', () => {
    const mixta = {
      producto: {
        presentaciones: [
          { presentacionId: 'u', unidades: 1, gramos: null },
          { presentacionId: 'c', unidades: null, gramos: 250 },
        ],
      },
      presentaciones: [
        { id: 'u', nombre: 'Unidad', propia: null },
        { id: 'c', nombre: 'Por cuarto', propia: null },
      ],
    };
    expect(recetaPorTamano(mixta)).toBe(true);
  });

  it('solo por peso, una sola receta que rinde en gramos', () => {
    const porPeso = {
      producto: { presentaciones: [{ presentacionId: 'c', unidades: null, gramos: 250 }] },
      presentaciones: [{ id: 'c', nombre: 'Por cuarto', propia: null }],
    };
    expect(recetaPorTamano(porPeso)).toBe(false);
  });
});

describe('la línea gris de cada producto en el celular', () => {
  const forma = (nombre: string, costo: number | null, precio: number | null) => ({
    nombre,
    costo,
    precio,
  });

  it('cuenta costo y precio de las formas que los tienen; el motivo ya va en la etiqueta', () => {
    expect(
      detalleDelProducto([forma('Docena', 300000, 2000000), forma('Unidad', null, 300000)]),
    ).toBe('Docena: cuesta $3.000,00 · se vende a $20.000,00');
    expect(detalleDelProducto([forma('Mediano', null, 400000)])).toBeUndefined();
  });
});

describe('los títulos de las tarjetas de la receta (Santiago, 2026-11-28)', () => {
  it('la del producto, sin tamaño; la de un tamaño, con el suyo', () => {
    expect(titulosDeLaReceta(null)).toEqual({
      rinde: 'Cuánto rinde',
      materiaPrima: 'Materia prima que lleva',
    });
    expect(titulosDeLaReceta('Mediano')).toEqual({
      rinde: 'Cuánto rinde el Mediano',
      materiaPrima: 'Materia prima que lleva el Mediano',
    });
  });
});
