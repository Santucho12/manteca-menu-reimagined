import { formatearPesos } from '../plata';

/** Lo que cuesta un gramo, mililitro o unidad de una preparación (pedido 221). */
export function textoDelCostoDePreparacion(
  centavos: number | null,
  unidad: 'g' | 'ml' | 'unidad',
): string {
  if (centavos === null) return 'Un insumo no tiene precio';
  const cada = unidad === 'unidad' ? 'la unidad' : `el ${unidad}`;
  return `${formatearPesos(Math.round(centavos))} ${cada}`;
}
