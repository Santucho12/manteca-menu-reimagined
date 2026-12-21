import { costoParaMostrar, type UnidadDeUso } from '../materia-prima/costo';

/** Lo que cuesta una preparación: por kilo, por litro o por unidad, como en Materia prima. */
export function textoDelCostoDePreparacion(centavos: number | null, unidad: UnidadDeUso): string {
  return costoParaMostrar(centavos, unidad) ?? 'Un insumo no tiene precio';
}

/** «Rinde 12 unidades», «Rinde 1.500 g». */
export function textoDelRinde(rinde: number, unidad: UnidadDeUso): string {
  const nombre = unidad !== 'unidad' ? unidad : rinde === 1 ? 'unidad' : 'unidades';
  return `Rinde ${rinde.toLocaleString('es-AR')} ${nombre}`;
}
