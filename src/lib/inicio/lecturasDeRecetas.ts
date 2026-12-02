import { rindeEnGramos, type MedidaDelMenu } from '../costos/medida';
import { todas } from '../reportes/consultas';
import type { Cliente } from '../supabase/cliente';
import type {
  DatosDeRecetas,
  RecetaParaAvisar,
  RenglonParaAvisar,
  UnidadDeUso,
} from './casosDeRecetas';

// Lo que Inicio lee para avisar errores de carga en las recetas (pedido 141), con la sesion del
// admin: las recetas activas de productos activos, sus renglones y como se vende cada categoria.

type RecetaLeida = {
  id: string;
  producto_id: string;
  rinde: number;
  cambio_de_costo_porcentaje: number | null;
  fecha_del_cambio_de_costo: string | null;
  presentaciones: { nombre: string } | null;
  productos: { nombre: string; categoria_id: string };
};
type RenglonLeido = {
  receta_id: string;
  insumo_id: string;
  cantidad: number;
  insumos: { nombre: string; unidad_de_uso: UnidadDeUso };
};
type FormaLeida = MedidaDelMenu & { categoria_id: string };

const COLUMNAS_DE_RECETA =
  'id, producto_id, rinde, cambio_de_costo_porcentaje, fecha_del_cambio_de_costo, ' +
  'presentaciones(nombre), productos!inner(nombre, categoria_id, activo, categorias!inner(activo))';

const recetasLeidas = (cliente: Cliente) =>
  todas<RecetaLeida>((desde, hasta) =>
    cliente
      .from('recetas')
      .select(COLUMNAS_DE_RECETA)
      .eq('activo', true)
      .eq('productos.activo', true)
      .eq('productos.categorias.activo', true)
      .order('id')
      .range(desde, hasta),
  );

const renglonesLeidos = (cliente: Cliente) =>
  todas<RenglonLeido>((desde, hasta) =>
    cliente
      .from('renglones_de_receta')
      .select('receta_id, insumo_id, cantidad, insumos!inner(nombre, unidad_de_uso)')
      .eq('activo', true)
      .order('id')
      .range(desde, hasta),
  );

const formasLeidas = (cliente: Cliente) =>
  todas<FormaLeida>((desde, hasta) =>
    cliente
      .from('presentaciones')
      .select('categoria_id, unidades, gramos')
      .eq('activo', true)
      .order('id')
      .range(desde, hasta),
  );

function categoriasPorPeso(formas: FormaLeida[]): Set<string> {
  const porCategoria = Map.groupBy(formas, (f) => f.categoria_id);
  const porPeso = [...porCategoria].filter(([, deLaCategoria]) => rindeEnGramos(deLaCategoria));
  return new Set(porPeso.map(([id]) => id));
}

const aReceta = (r: RecetaLeida, porPeso: Set<string>): RecetaParaAvisar => ({
  id: r.id,
  productoId: r.producto_id,
  producto: r.productos.nombre,
  forma: r.presentaciones?.nombre ?? null,
  rinde: Number(r.rinde),
  porPeso: porPeso.has(r.productos.categoria_id),
  cambio: r.cambio_de_costo_porcentaje === null ? null : Number(r.cambio_de_costo_porcentaje),
  fechaDelCambio: r.fecha_del_cambio_de_costo,
});

const aRenglon = (r: RenglonLeido): RenglonParaAvisar => ({
  recetaId: r.receta_id,
  insumoId: r.insumo_id,
  insumo: r.insumos.nombre,
  unidad: r.insumos.unidad_de_uso,
  cantidad: Number(r.cantidad),
});

/** Todo a la vez: cada viaje a la base suma tiempo. */
export async function leerRecetasParaAvisar(cliente: Cliente): Promise<DatosDeRecetas> {
  const [leidas, renglones, formas] = await Promise.all([
    recetasLeidas(cliente),
    renglonesLeidos(cliente),
    formasLeidas(cliente),
  ]);
  const porPeso = categoriasPorPeso(formas);
  const recetas = leidas.map((r) => aReceta(r, porPeso));
  const activas = new Set(recetas.map((r) => r.id));
  const deActivas = renglones.filter((r) => activas.has(r.receta_id)).map(aRenglon);
  return { recetas, renglones: deActivas };
}
