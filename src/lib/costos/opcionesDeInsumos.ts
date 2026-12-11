import type { InsumoParaReceta } from './receta';

/** Las opciones para elegir un insumo; una preparación lo dice (Santiago, 2026-12-10). */
export const opcionesDeInsumos = (insumos: InsumoParaReceta[]) => [
  { valor: '', texto: 'Elegí un insumo' },
  ...insumos.map((i) => ({
    valor: i.id,
    texto: `${i.nombre} (${i.unidad})${i.esPreparacion ? ' · Preparación' : ''}`,
  })),
];
