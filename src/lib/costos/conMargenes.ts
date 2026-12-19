import type { FiltroDeCostos } from './lista';

// Los recargos (lo que deja cada producto) son del admin: el encargado ve lo que cuesta y a cuánto
// se vende (Santiago, 2026-12-18, pedido 231).
const TITULOS = [
  'Producto',
  'Presentación',
  'Costo',
  'Precio',
  'Ganancia',
  'Recargo',
  'Sugerido',
] as const;
export type TituloDeCostos = (typeof TITULOS)[number];
const DE_MARGEN: TituloDeCostos[] = ['Ganancia', 'Recargo', 'Sugerido'];

export const titulosDeCostos = (conMargenes: boolean): TituloDeCostos[] =>
  TITULOS.filter((titulo) => conMargenes || !DE_MARGEN.includes(titulo));

const OPCIONES: { valor: '' | Exclude<FiltroDeCostos, 'todos'>; texto: string }[] = [
  { valor: '', texto: 'Todos los productos' },
  { valor: 'debajo', texto: 'Debajo del mínimo' },
  { valor: 'sin_costo', texto: 'Sin costo' },
];

export const filtrosQueSeOfrecen = (conMargenes: boolean) =>
  OPCIONES.filter((opcion) => conMargenes || opcion.valor !== 'debajo');

export const filtroPermitido = (filtro: FiltroDeCostos, conMargenes: boolean): FiltroDeCostos =>
  filtro === 'debajo' && !conMargenes ? 'todos' : filtro;
