import { describe, expect, it } from 'vitest';
import {
  aCentavos,
  categoriaParaLaBase,
  esquemaAumento,
  esquemaCategoria,
  esquemaProducto,
  productoParaLaBase,
  type DatosDeCategoria,
} from './esquemas';

const CATEGORIA: DatosDeCategoria = {
  id: '',
  nombre: 'Facturas',
  subtitulo: '',
  icono: '🥐',
  foto: '',
  precioCompartido: true,
  presentaciones: [
    { id: '', nombre: 'Docena', compartido: '20000', compartidoOriginal: '' },
    { id: '', nombre: 'Unidad', compartido: '', compartidoOriginal: '' },
  ],
};

describe('esquemas del menu', () => {
  it('acepta una categoria con presentaciones y precio compartido', () => {
    expect(esquemaCategoria.safeParse(CATEGORIA).success).toBe(true);
  });

  it('pide nombre y al menos una forma de venta', () => {
    const sinNada = esquemaCategoria.safeParse({ ...CATEGORIA, nombre: ' ', presentaciones: [] });
    expect(sinNada.error?.issues.map((i) => i.message)).toEqual([
      'Escribí el nombre.',
      'Agregá al menos una forma de venta.',
    ]);
  });

  it('acepta hasta 6 formas de venta', () => {
    const forma = { id: '', nombre: 'Unidad', compartido: '', compartidoOriginal: '' };
    const siete = esquemaCategoria.safeParse({
      ...CATEGORIA,
      presentaciones: Array(7).fill(forma),
    });
    expect(siete.error?.issues.map((i) => i.message)).toEqual(['Usá hasta 6 formas de venta.']);
  });

  it.each(['1500,50', '-3', '0', '12.345.678'])('rechaza el precio %s', (texto) => {
    const datos = {
      ...CATEGORIA,
      presentaciones: [{ id: '', nombre: 'Unidad', compartido: texto, compartidoOriginal: '' }],
    };
    expect(esquemaCategoria.safeParse(datos).success).toBe(false);
  });

  it('acepta el precio con los puntos de miles que se ponen solos (pedido 165)', () => {
    const datos = {
      ...CATEGORIA,
      presentaciones: [{ id: '', nombre: 'Unidad', compartido: '1.500', compartidoOriginal: '' }],
    };
    expect(esquemaCategoria.safeParse(datos).success).toBe(true);
  });

  it('acepta la medida con puntos de miles: un kilo son 1.000 gramos (pedido 165)', () => {
    const kilo = { id: '', nombre: 'Kilo', compartido: '', compartidoOriginal: '' };
    const datos = {
      ...CATEGORIA,
      presentaciones: [{ ...kilo, medida: 'gramos' as const, cantidad: '1.000' }],
    };
    expect(esquemaCategoria.safeParse(datos).success).toBe(true);
    expect(categoriaParaLaBase(datos).presentaciones[0]).toMatchObject({ gramos: 1000 });
  });

  it('el porcentaje va de -50 a 200 y no puede ser 0', () => {
    const base = { categoriaId: '', redondeo: '10000' };
    expect(esquemaAumento.safeParse({ ...base, porcentaje: '-50' }).success).toBe(true);
    expect(esquemaAumento.safeParse({ ...base, porcentaje: '201' }).success).toBe(false);
    expect(esquemaAumento.safeParse({ ...base, porcentaje: '0' }).success).toBe(false);
    expect(esquemaAumento.safeParse({ ...base, porcentaje: '7.5' }).success).toBe(false);
  });

  it('pide elegir una categoria para el producto', () => {
    const producto = {
      id: '',
      categoriaId: '',
      nombre: 'Flor',
      descripcion: '',
      etiqueta: '',
      visible: true,
      precios: [],
    };
    expect(esquemaProducto.safeParse(producto).error?.issues[0]?.message).toBe(
      'Elegí una categoría.',
    );
  });
});

const ID = '3f0c1d2e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';
const OTRO = '4a1b2c3d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';

describe('conversion a lo que recibe la base', () => {
  it('pasa pesos a centavos y vacio a sin precio', () => {
    expect(aCentavos('4000')).toBe(400000);
    expect(aCentavos('12.500')).toBe(1250000);
    expect(aCentavos(' ')).toBeNull();
  });

  it('una categoria nueva va sin ids y manda solo los compartidos que cambiaron', () => {
    expect(categoriaParaLaBase(CATEGORIA)).toEqual({
      id: null,
      nombre: 'Facturas',
      subtitulo: null,
      icono: '🥐',
      foto: null,
      presentaciones: [
        { id: null, nombre: 'Docena', monto_compartido_centavos: 2000000 },
        { id: null, nombre: 'Unidad' },
      ],
    });
  });

  it('no manda un compartido que no se toco: asi no pisa un aumento hecho en el medio', () => {
    const presentaciones = [
      { id: ID, nombre: 'Docena', compartido: '20000', compartidoOriginal: '20000' },
    ];
    const base = categoriaParaLaBase({ ...CATEGORIA, presentaciones });
    expect(base.presentaciones).toEqual([{ id: ID, nombre: 'Docena' }]);
  });

  it('sacar la casilla de precio compartido saca los que habia', () => {
    const presentaciones = [
      { id: ID, nombre: 'Docena', compartido: '20000', compartidoOriginal: '20000' },
    ];
    const base = categoriaParaLaBase({ ...CATEGORIA, precioCompartido: false, presentaciones });
    expect(base.presentaciones).toEqual([
      { id: ID, nombre: 'Docena', monto_compartido_centavos: null },
    ]);
  });

  it('un producto manda solo los precios que cambiaron', () => {
    const producto = {
      id: '',
      categoriaId: ID,
      nombre: 'Flor',
      descripcion: '',
      etiqueta: '' as const,
      visible: true,
      precios: [
        { presentacionId: ID, monto: '3500', original: '', seVende: true },
        { presentacionId: OTRO, monto: '1000', original: '1000', seVende: true },
      ],
    };
    expect(productoParaLaBase(producto)).toEqual({
      id: null,
      categoria_id: ID,
      nombre: 'Flor',
      descripcion: null,
      etiqueta: null,
      visible: true,
      precios: [{ presentacion_id: ID, monto_centavos: 350000 }],
      apagadas: [],
    });
  });

  it('una forma que no se vende va en apagadas y sin precio (pedido 132)', () => {
    const producto = {
      id: '',
      categoriaId: ID,
      nombre: 'Capuccino',
      descripcion: '',
      etiqueta: '' as const,
      visible: true,
      precios: [
        { presentacionId: ID, monto: '4000', original: '', seVende: false },
        { presentacionId: OTRO, monto: '6100', original: '', seVende: true },
      ],
    };
    expect(productoParaLaBase(producto)).toMatchObject({
      precios: [{ presentacion_id: OTRO, monto_centavos: 610000 }],
      apagadas: [ID],
    });
    const todas = producto.precios.map((p) => ({ ...p, seVende: false }));
    expect(esquemaProducto.safeParse({ ...producto, precios: todas }).success).toBe(false);
  });
});
