import { unValor } from '../usuarios/presentacion';
import type { FiltroDeCostos, FiltrosDeCostos } from './lista';

export type ParametrosDeCostos = Record<string, string | string[] | undefined>;

const FILTROS: FiltroDeCostos[] = ['todos', 'debajo', 'sin_costo'];

/** El filtro y lo buscado, leidos de la URL: asi el aviso de Inicio lleva filtrado. */
export function filtrosDeCostos(parametros: ParametrosDeCostos): FiltrosDeCostos {
  const filtro = unValor(parametros.filtro) as FiltroDeCostos;
  return {
    filtro: FILTROS.includes(filtro) ? filtro : 'todos',
    q: (unValor(parametros.q) ?? '').trim(),
  };
}

export function enlaceDeCostos({ filtro, q }: FiltrosDeCostos): string {
  const parametros = new URLSearchParams();
  if (filtro !== 'todos') parametros.set('filtro', filtro);
  if (q) parametros.set('q', q);
  const texto = parametros.toString();
  return texto ? `/admin/costos?${texto}` : '/admin/costos';
}

const VACIOS: Record<FiltroDeCostos, { titulo: string; texto: string }> = {
  todos: {
    titulo: 'Todavía no hay productos en el menú',
    texto: 'Cargalos en Menú y después su receta acá.',
  },
  debajo: {
    titulo: 'Ningún producto está debajo del mínimo',
    texto: 'Todos los que tienen costo dejan al menos el margen mínimo.',
  },
  sin_costo: { titulo: 'Todos tienen costo', texto: 'No queda ningún producto sin costo.' },
};

export const vacioDeCostos = (filtro: FiltroDeCostos, q = '') =>
  q
    ? {
        titulo: `No encontramos «${q}»`,
        texto: 'Probá con otra parte del nombre o de la categoría.',
      }
    : VACIOS[filtro];
