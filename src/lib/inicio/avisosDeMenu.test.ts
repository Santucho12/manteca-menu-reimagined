import { describe, expect, it } from 'vitest';
import { avisosDeInicio } from './avisos';
import { avisosDeMenu, numerosDeMenu } from './avisosDeMenu';
import type { CasosDeMenu } from './casosDeMenu';
import { gruposDeAvisos } from './gruposDeAvisos';

const casos = (cambios: Partial<CasosDeMenu>): CasosDeMenu => ({
  sinMedida: [],
  sinReceta: [],
  pocoMargen: [],
  sinPrecio: [],
  raros: [],
  vacias: [],
  objetivo: 65,
  ...cambios,
});
const uno = (cambios: Partial<CasosDeMenu>) => avisosDeMenu(casos(cambios))[0]!;
const medialuna = { id: 'm', nombre: 'Medialuna' };
const docena = { categoriaId: 'f', categoria: 'Facturas', forma: 'Docena' };
const raro = { ...medialuna, forma: 'Unidad', precio: 12_000, normal: 120_000 };

describe('avisos de menu', () => {
  it('sin nada que atender no hay avisos', () => {
    expect(avisosDeMenu(casos({}))).toEqual([]);
    expect(avisosDeMenu()).toEqual([]);
  });

  it('una forma sin medida lleva a su categoria; varias, al Menu', () => {
    expect(uno({ sinMedida: [docena] })).toMatchObject({
      texto: 'En Facturas, «Docena» no dice cuánto trae.',
      enlace: '/admin/menu/categorias/f',
      seccion: 'menu',
      cantidad: 1,
    });
    expect(uno({ sinMedida: [docena, { ...docena, forma: 'Media docena' }] })).toMatchObject({
      texto: '2 formas de venta no dicen cuánto traen.',
      enlace: '/admin/menu',
      detalle: 'Facturas · Docena, Facturas · Media docena.',
      cantidad: 2,
    });
  });

  it('un producto sin receta lleva a Costos; varios, al filtro Sin costo', () => {
    expect(uno({ sinReceta: [medialuna] })).toMatchObject({
      texto: 'Medialuna no tiene receta.',
      enlace: '/admin/costos/productos/m',
      seccion: 'costos',
    });
    const tres = ['Medialuna', 'Cañoncito', 'Vigilante'].map((n) => ({ id: n, nombre: n }));
    expect(uno({ sinReceta: tres })).toMatchObject({
      texto: '3 productos no tienen receta.',
      enlace: '/admin/costos?filtro=sin_costo',
      detalle: 'Medialuna, Cañoncito y 1 más. Sin receta no tienen costo.',
      cantidad: 3,
    });
  });

  it('un mas vendido que deja poco dice cuanto y el objetivo', () => {
    const poco = { ...medialuna, porcentaje: 58.33 };
    expect(uno({ pocoMargen: [poco] })).toMatchObject({
      texto:
        'Medialuna es de lo que más vendés y tiene un recargo de 58,3 %, menos que tu objetivo de 65 %.',
      enlace: '/admin/costos/productos/m',
      seccion: 'costos',
    });
    expect(uno({ pocoMargen: [poco, { ...poco, id: 'x' }] })).toMatchObject({
      texto: '2 de tus más vendidos tienen un recargo menor que tu objetivo de 65 %.',
      enlace: '/admin/costos',
      cantidad: 2,
    });
  });

  it('un producto de la carta sin precio lleva al producto; varios, al Menu', () => {
    expect(uno({ sinPrecio: [medialuna] })).toMatchObject({
      texto: 'Medialuna está en la carta sin precio.',
      enlace: '/admin/menu/productos/m',
      seccion: 'menu',
    });
    expect(uno({ sinPrecio: [medialuna, { id: 'x', nombre: 'Otro' }] })).toMatchObject({
      texto: '2 productos de la carta no tienen precio.',
      enlace: '/admin/menu',
    });
  });

  it('un precio raro muestra el cargado y el normal', () => {
    expect(uno({ raros: [raro] })).toMatchObject({
      texto: 'Revisá el precio de Medialuna (Unidad): $120,00.',
      detalle: 'Lo normal en su categoría es $1.200,00.',
      enlace: '/admin/menu/productos/m',
      seccion: 'menu',
    });
    expect(uno({ raros: [raro, { ...raro, id: 'x' }] })).toMatchObject({
      texto: '2 precios parecen mal cargados.',
      enlace: '/admin/menu',
    });
  });

  it('una categoria vacia lleva a la categoria; varias, al Menu', () => {
    const tortas = { id: 't', nombre: 'Tortas' };
    expect(uno({ vacias: [tortas] })).toMatchObject({
      texto: 'La categoría Tortas está visible y no tiene productos para mostrar.',
      enlace: '/admin/menu/categorias/t',
      seccion: 'menu',
    });
    expect(uno({ vacias: [tortas, { id: 'p', nombre: 'Panes' }] })).toMatchObject({
      texto: '2 categorías visibles no tienen productos para mostrar.',
      enlace: '/admin/menu',
      detalle: 'Tortas, Panes.',
    });
  });

  it('numerosDeMenu suma los casos de cada seccion de la barra', () => {
    const lo = casos({ sinReceta: [medialuna], sinMedida: [docena], raros: [raro, raro] });
    expect(numerosDeMenu(lo)).toEqual({ menu: 3, costos: 1 });
    expect(numerosDeMenu(casos({}))).toEqual({ menu: 0, costos: 0 });
  });

  it('en Inicio van al final, y los de Menu en su grupo', () => {
    const vacio = { cantidad: 0, desde: null };
    const avisos = avisosDeInicio({
      conDiferencia: vacio,
      ayerSinCierre: null,
      pendientes: 0,
      sinClasificar: { ...vacio, categoriaId: null },
      menu: casos({ sinPrecio: [medialuna], sinReceta: [medialuna] }),
    });
    expect(avisos.map((a) => a.enlace)).toEqual([
      '/admin/costos/productos/m',
      '/admin/menu/productos/m',
    ]);
    expect(gruposDeAvisos(avisos).map((g) => g.titulo)).toEqual(['Costos', 'Menú']);
  });
});
