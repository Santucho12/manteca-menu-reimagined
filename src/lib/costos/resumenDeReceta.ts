import { formatearPesos } from '../plata';
import type { Receta } from './receta';

const UNIDAD = { g: ' g', ml: ' ml', unidad: '' } as const;
const numero = (valor: number) => valor.toLocaleString('es-AR');

/** Qué lleva una receta, en una línea: «14 g de Café en grano · 120 ml de Leche». */
export function resumenDeReceta(receta: Receta): string {
  if (receta.renglones.length === 0) return 'Sin materia prima cargada';
  return receta.renglones
    .map((r) => `${numero(r.cantidad)}${UNIDAD[r.unidad]} de ${r.nombre}`)
    .join(' · ');
}

type ParaDecidir = {
  producto: {
    presentaciones: { presentacionId: string; unidades: number | null; gramos: number | null }[];
  };
  presentaciones: { id: string; propia: unknown }[];
};

/**
 * Si el producto lleva una receta por tamaño: cuando una forma no se cuenta en unidades ni en
 * gramos (los tamaños del café) o ya tiene receta propia. Así se ven todas juntas, una debajo
 * de la otra (Santiago, 2026-11-28). También si la categoría mezcla unidad y peso.
 */
export function recetaPorTamano({ producto, presentaciones }: ParaDecidir): boolean {
  const formas = producto.presentaciones;
  const sinMedida = formas.some((p) => p.unidades === null && p.gramos === null);
  // Unidad y peso juntos: la receta rinde en unidades y la forma por peso necesita la suya.
  const mixta = formas.some((p) => p.unidades !== null) && formas.some((p) => p.unidades === null);
  return sinMedida || mixta || presentaciones.some((p) => p.propia);
}

type FormaConNumeros = { nombre: string; costo: number | null; precio: number | null };
const pesos = (centavos: number | null) => (centavos === null ? '—' : formatearPesos(centavos));

/**
 * La línea gris de un producto en el celular: costo y precio de las formas que tienen costo. Lo
 * que falta ya lo dice la etiqueta de cada forma (revisión de Costos, 2026-11-28).
 */
export function detalleDelProducto(formas: FormaConNumeros[]): string | undefined {
  const conCosto = formas.filter((f) => f.costo !== null);
  if (conCosto.length === 0) return undefined;
  return conCosto
    .map((f) => `${f.nombre}: cuesta ${pesos(f.costo)} · se vende a ${pesos(f.precio)}`)
    .join(' · ');
}

export type TitulosDeLaReceta = { rinde: string; materiaPrima: string };

/** Los títulos de las dos tarjetas: en la receta de un tamaño, dicen cuál (Santiago, 2026-11-28). */
export function titulosDeLaReceta(tamano: string | null): TitulosDeLaReceta {
  const del = tamano ? ` el ${tamano}` : '';
  return { rinde: `Cuánto rinde${del}`, materiaPrima: `Materia prima que lleva${del}` };
}
