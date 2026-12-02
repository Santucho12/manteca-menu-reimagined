import { diaEnArgentina } from '../fechas';
import { sumarDias } from '../reportes/periodos';

// Las reglas de los avisos de Costos que detectan errores de carga en las recetas (Santiago,
// 2026-11-28, pedido 141). Los numeros los propuso Claude: en el local de ejemplo, lo normal
// llega a 7 veces lo habitual, y ninguna receta del producto rinde 1 con 1 kg o mas.
/** Desde cuantas veces mas o menos que lo habitual una cantidad parece mal cargada. */
export const VECES_DE_CANTIDAD_RARA = 100;
/** Con menos recetas que lleven el insumo no se sabe que es lo habitual. */
export const RECETAS_PARA_COMPARAR = 2;
/** Una receta que rinde 1 y lleva esto o mas, en gramos y ml, parece sin el rinde cargado. */
export const GRAMOS_DE_RINDE_SOSPECHOSO = 1000;
/** Desde cuanto por ciento un cambio de receta movio mucho el costo. */
export const CAMBIO_FUERTE = 30;
export const DIAS_DE_CAMBIO = 7;

export type UnidadDeUso = 'g' | 'ml' | 'unidad';
export type RecetaParaAvisar = {
  id: string;
  productoId: string;
  producto: string;
  /** El tamaño, si es la receta de uno; nulo si es la del producto. */
  forma: string | null;
  rinde: number;
  /** La categoria se vende solo por peso: ahi la receta rinde en gramos. */
  porPeso: boolean;
  /** Cuanto movio el costo el ultimo guardado, en %; nulo si no habia un antes. */
  cambio: number | null;
  fechaDelCambio: string | null;
};
export type RenglonParaAvisar = {
  recetaId: string;
  insumoId: string;
  insumo: string;
  unidad: UnidadDeUso;
  cantidad: number;
};
export type DatosDeRecetas = { recetas: RecetaParaAvisar[]; renglones: RenglonParaAvisar[] };

type DeProducto = { productoId: string; producto: string };
export type CantidadRara = DeProducto & {
  insumo: string;
  unidad: UnidadDeUso;
  cantidad: number;
  habitual: number;
};
export type RindeSospechoso = DeProducto & { gramos: number };
export type CambioFuerte = DeProducto & { porcentaje: number };
export type CasosDeRecetas = {
  cantidadesRaras: CantidadRara[];
  rindesSospechosos: RindeSospechoso[];
  cambiosFuertes: CambioFuerte[];
};

const deProducto = (r: RecetaParaAvisar): DeProducto => ({
  productoId: r.productoId,
  producto: r.forma ? `${r.producto} (${r.forma})` : r.producto,
});

function mediana(valores: number[]): number {
  const orden = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[medio]! : (orden[medio - 1]! + orden[medio]!) / 2;
}

const esRara = (cantidad: number, habitual: number) =>
  cantidad >= habitual * VECES_DE_CANTIDAD_RARA || cantidad * VECES_DE_CANTIDAD_RARA <= habitual;

function cantidadesRaras(datos: DatosDeRecetas): CantidadRara[] {
  const recetas = new Map(datos.recetas.map((r) => [r.id, r]));
  return datos.renglones.flatMap((r) => {
    const receta = recetas.get(r.recetaId);
    const otras = datos.renglones.filter(
      (o) => o.insumoId === r.insumoId && o.recetaId !== r.recetaId,
    );
    if (!receta || otras.length < RECETAS_PARA_COMPARAR) return [];
    const habitual = mediana(otras.map((o) => o.cantidad));
    if (!esRara(r.cantidad, habitual)) return [];
    const { insumo, unidad, cantidad } = r;
    return [{ ...deProducto(receta), insumo, unidad, cantidad, habitual }];
  });
}

function gramosDe(receta: RecetaParaAvisar, renglones: RenglonParaAvisar[]): number {
  return renglones
    .filter((r) => r.recetaId === receta.id && r.unidad !== 'unidad')
    .reduce((suma, r) => suma + r.cantidad, 0);
}

function rindesSospechosos(datos: DatosDeRecetas): RindeSospechoso[] {
  // Una receta por tamaño hace uno solo (un café) y en una categoria por peso rinde en gramos.
  return datos.recetas
    .filter((r) => r.forma === null && !r.porPeso && r.rinde <= 1)
    .map((r) => ({ ...deProducto(r), gramos: gramosDe(r, datos.renglones) }))
    .filter((r) => r.gramos >= GRAMOS_DE_RINDE_SOSPECHOSO);
}

function cambiosFuertes(recetas: RecetaParaAvisar[], hoy: string): CambioFuerte[] {
  const desde = sumarDias(hoy, 1 - DIAS_DE_CAMBIO);
  return recetas.flatMap((r) => {
    if (r.cambio === null || r.fechaDelCambio === null) return [];
    if (Math.abs(r.cambio) < CAMBIO_FUERTE) return [];
    if (diaEnArgentina(new Date(r.fechaDelCambio)) < desde) return [];
    return [{ ...deProducto(r), porcentaje: r.cambio }];
  });
}

/** Lo que Inicio avisa de las recetas, en Costos. */
export function casosDeRecetas(datos: DatosDeRecetas, hoy: string): CasosDeRecetas {
  return {
    cantidadesRaras: cantidadesRaras(datos),
    rindesSospechosos: rindesSospechosos(datos),
    cambiosFuertes: cambiosFuertes(datos.recetas, hoy),
  };
}
