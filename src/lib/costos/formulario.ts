import { contenidoParaEditar } from '../materia-prima/esquemas';
import type { InsumoParaReceta, Receta, RecetaDelProducto } from './consultas';
import { rindeEnGramos } from './medida';
import type { DatosDeReceta } from './esquemas';

// La menor cantidad que se guarda: tres decimales.
const MINIMO = 0.001;

/** La receta escrita; `parte`, cuánto de la tanda va en esta forma de venta. */
function comoSeEscribe(receta: Receta | null, parte?: number) {
  return {
    rinde: receta && parte === undefined ? contenidoParaEditar(receta.rinde) : '1',
    desperdicio: receta ? contenidoParaEditar(receta.desperdicio) : '0',
    renglones: (receta?.renglones ?? []).map((r) => ({
      insumoId: r.insumoId,
      cantidad: contenidoParaEditar(Math.max(MINIMO, r.cantidad * (parte ?? 1))),
    })),
  };
}

/**
 * Qué parte de la tanda es una forma de venta: de 40 medialunas, la docena lleva 12 de 40. Es la
 * misma cuenta que hace el costo en la base. Sin medida (un café Mediano), la de una unidad.
 */
function parteDeLaTanda({ producto, base }: RecetaDelProducto, presentacion: string): number {
  const forma = producto.presentaciones.find((p) => p.presentacionId === presentacion);
  const enGramos = rindeEnGramos(producto.presentaciones);
  const medida = enGramos ? forma?.gramos : forma?.unidades;
  return (medida ?? 1) / (base?.rinde || 1);
}

/**
 * El formulario de la receta que se edita: la del producto o la propia de una presentacion.
 * Una presentacion sin receta propia arranca con su parte de la del producto: copiada entera, la
 * unidad costaba como toda la tanda (pedido 242).
 */
export function datosDeLaReceta(receta: RecetaDelProducto, presentacion: string): DatosDeReceta {
  const elegida = receta.presentaciones.find((p) => p.id === presentacion);
  const productoId = receta.producto.productoId;
  if (!elegida) return { productoId, presentacionId: '', ...comoSeEscribe(receta.base) };
  const escrita = elegida.propia
    ? comoSeEscribe(elegida.propia)
    : comoSeEscribe(receta.base, parteDeLaTanda(receta, elegida.id));
  return { productoId, presentacionId: elegida.id, ...escrita };
}

/**
 * Los insumos para elegir en la receta: los activos y, marcados, los desactivados que ya
 * estaban en ella, que la receta sigue usando (regla 2 de Materia prima).
 */
export function insumosDeLaReceta(insumos: InsumoParaReceta[], receta: RecetaDelProducto) {
  const recetas = [receta.base, ...receta.presentaciones.map((p) => p.propia)];
  const apagados = recetas
    .flatMap((r) => r?.renglones ?? [])
    .filter((r) => !r.activoElInsumo && !insumos.some((i) => i.id === r.insumoId));
  const unicos = [...new Map(apagados.map((r) => [r.insumoId, r])).values()];
  return {
    insumos: [
      ...insumos,
      ...unicos.map((r) => ({
        id: r.insumoId,
        nombre: `${r.nombre} (desactivado)`,
        unidad: r.unidad,
        esPreparacion: false,
      })),
    ],
    desactivados: unicos.map((r) => r.insumoId),
  };
}
