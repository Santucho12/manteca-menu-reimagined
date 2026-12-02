import { describe, expect, it } from 'vitest';
import { casosDeRecetas, type DatosDeRecetas, type RecetaParaAvisar } from './casosDeRecetas';

// Pedido 141: tres avisos de Costos que detectan errores de carga en las recetas.
const HOY = '2026-11-28';

const receta = (id: string, cambios: Partial<RecetaParaAvisar> = {}): RecetaParaAvisar => ({
  id,
  productoId: `p-${id}`,
  producto: `Producto ${id}`,
  forma: null,
  rinde: 10,
  porPeso: false,
  cambio: null,
  fechaDelCambio: null,
  ...cambios,
});
const renglon = (recetaId: string, cantidad: number, insumoId = 'harina', unidad = 'g') => ({
  recetaId,
  insumoId,
  insumo: insumoId === 'harina' ? 'Harina' : 'Huevo',
  unidad: unidad as 'g' | 'ml' | 'unidad',
  cantidad,
});
const datos = (cambios: Partial<DatosDeRecetas>): DatosDeRecetas => ({
  recetas: [],
  renglones: [],
  ...cambios,
});

describe('cantidades sospechosas', () => {
  const tres = [receta('a'), receta('b'), receta('c')];

  it('una cantidad 100 veces la habitual del insumo en las otras recetas', () => {
    const renglones = [renglon('a', 500), renglon('b', 300), renglon('c', 50_000)];
    const { cantidadesRaras } = casosDeRecetas(datos({ recetas: tres, renglones }), HOY);
    expect(cantidadesRaras).toEqual([
      expect.objectContaining({
        productoId: 'p-c',
        insumo: 'Harina',
        cantidad: 50_000,
        habitual: 400,
      }),
    ]);
  });

  it('o 100 veces menos: gramos cargados como kilos', () => {
    const renglones = [renglon('a', 500), renglon('b', 500), renglon('c', 0.5)];
    const { cantidadesRaras } = casosDeRecetas(datos({ recetas: tres, renglones }), HOY);
    expect(cantidadesRaras.map((c) => c.productoId)).toEqual(['p-c']);
  });

  it('no avisa lo que llega a 99 veces, ni con menos de 2 otras recetas para comparar', () => {
    const casi = [renglon('a', 100), renglon('b', 100), renglon('c', 9_900)];
    expect(casosDeRecetas(datos({ recetas: tres, renglones: casi }), HOY).cantidadesRaras).toEqual(
      [],
    );
    const solas = [renglon('a', 1), renglon('b', 50_000)];
    expect(casosDeRecetas(datos({ recetas: tres, renglones: solas }), HOY).cantidadesRaras).toEqual(
      [],
    );
  });
});

describe('rinde 1 sospechoso', () => {
  const pesada = [
    renglon('a', 800),
    renglon('a', 300, 'leche', 'ml'),
    renglon('a', 4, 'huevo', 'unidad'),
  ];

  it('la receta del producto rinde 1 y lleva 1 kg o más de insumos en gramos y ml', () => {
    const recetas = [receta('a', { rinde: 1 })];
    const { rindesSospechosos } = casosDeRecetas(datos({ recetas, renglones: pesada }), HOY);
    expect(rindesSospechosos).toEqual([
      expect.objectContaining({ productoId: 'p-a', producto: 'Producto a', gramos: 1100 }),
    ]);
  });

  it('no mira las recetas por tamaño, las de categorías por peso ni las que rinden más', () => {
    const casos = (cambios: Partial<RecetaParaAvisar>) =>
      casosDeRecetas(datos({ recetas: [receta('a', cambios)], renglones: pesada }), HOY);
    expect(casos({ rinde: 1, forma: 'Grande' }).rindesSospechosos).toEqual([]);
    expect(casos({ rinde: 1, porPeso: true }).rindesSospechosos).toEqual([]);
    expect(casos({ rinde: 2 }).rindesSospechosos).toEqual([]);
    const livianos = [renglon('a', 999)];
    const recetas = [receta('a', { rinde: 1 })];
    expect(casosDeRecetas(datos({ recetas, renglones: livianos }), HOY).rindesSospechosos).toEqual(
      [],
    );
  });
});

describe('cambios de receta que movieron mucho el costo', () => {
  const con = (cambio: number | null, fechaDelCambio: string | null) =>
    casosDeRecetas(datos({ recetas: [receta('a', { cambio, fechaDelCambio })] }), HOY)
      .cambiosFuertes;

  it('30 % o más, para arriba o para abajo, en los últimos 7 días', () => {
    expect(con(60, '2026-11-28T12:00:00Z')).toEqual([
      expect.objectContaining({ productoId: 'p-a', porcentaje: 60 }),
    ]);
    expect(con(-30, '2026-11-22T15:00:00Z')).toHaveLength(1);
  });

  it('no avisa menos de 30 %, lo de hace más de 7 días ni una receta sin antes', () => {
    expect(con(29.9, '2026-11-28T12:00:00Z')).toEqual([]);
    expect(con(80, '2026-11-21T15:00:00Z')).toEqual([]);
    expect(con(null, '2026-11-28T12:00:00Z')).toEqual([]);
  });

  it('el nombre lleva el tamaño cuando la receta es de uno', () => {
    const recetas = [
      receta('a', { forma: 'Grande', cambio: 40, fechaDelCambio: '2026-11-28T12:00:00Z' }),
    ];
    expect(casosDeRecetas(datos({ recetas }), HOY).cambiosFuertes[0]!.producto).toBe(
      'Producto a (Grande)',
    );
  });
});
