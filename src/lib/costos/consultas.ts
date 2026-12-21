import type { Cliente } from '../supabase/cliente';
import { filaDeCosto, type EstadoDelCosto, type FilaDeCosto, type Margenes } from './calculo';
import { filtrarCostos, sinLasApagadas, type FiltrosDeCostos } from './lista';
import type { MedidaDelMenu } from './medida';

export { presentacionesParaAjustar, type CategoriaParaAjustar } from './ajustes';
export {
  insumosParaReceta,
  recetaDelProducto,
  type InsumoParaReceta,
  type Receta,
  type RecetaDelProducto,
} from './receta';

export type PresentacionConCosto = FilaDeCosto &
  MedidaDelMenu & {
    presentacionId: string;
    nombre: string;
    estado: EstadoDelCosto;
  };
export type ProductoConCosto = {
  productoId: string;
  producto: string;
  categoria: string;
  /** El lugar de su categoría en el menú. */
  categoriaOrden: number;
  presentaciones: PresentacionConCosto[];
};
type Costo = {
  producto_id: string;
  presentacion_id: string;
  costo_centavos: number | null;
  estado: string;
};
type Producto = {
  id: string;
  nombre: string;
  categoria_id: string;
  categorias: { nombre: string; orden: number } | null;
};
type Presentacion = MedidaDelMenu & {
  id: string;
  nombre: string;
  categoria_id: string;
  orden: number;
};
type Precio = { presentacion_id: string; producto_id: string | null; monto_centavos: number };
type Apagada = { producto_id: string; presentacion_id: string };
type Menu = {
  productos: Producto[];
  presentaciones: Presentacion[];
  precios: Precio[];
  apagadas: Apagada[];
};

const POR_DEFECTO: Margenes = { objetivo: 186, minimo: 100 };

export function comprobar<T>(
  respuesta: { data: T | null; error: { message: string } | null },
  que: string,
): T {
  if (respuesta.error) throw new Error(`No pudimos leer ${que}: ${respuesta.error.message}`);
  return respuesta.data as T;
}

/** Los recargos del local (pedido 222); si el admin nunca los cambio, 186 % y 100 %. */
export async function margenesDelLocal(cliente: Cliente): Promise<Margenes> {
  const { data, error } = await cliente
    .from('configuracion_de_costos')
    .select('recargo_objetivo_porcentaje, recargo_minimo_porcentaje')
    .maybeSingle();
  if (error) throw new Error(`No pudimos leer los recargos: ${error.message}`);
  if (!data) return POR_DEFECTO;
  return { objetivo: data.recargo_objetivo_porcentaje, minimo: data.recargo_minimo_porcentaje };
}

// Con cuánto es cada forma según el Menú: la receta de lo que se vende por peso rinde en gramos.
const COLUMNAS_DE_PRESENTACION = 'id, nombre, categoria_id, orden, unidades, gramos';

async function leerMenu(cliente: Cliente): Promise<Menu> {
  const [productos, presentaciones, precios, apagadas] = await Promise.all([
    cliente
      .from('productos')
      .select('id, nombre, categoria_id, categorias(nombre, orden)')
      .eq('activo', true),
    cliente.from('presentaciones').select(COLUMNAS_DE_PRESENTACION).eq('activo', true),
    cliente
      .from('precios')
      .select('presentacion_id, producto_id, monto_centavos')
      .eq('activo', true),
    cliente.from('formas_apagadas').select('producto_id, presentacion_id').eq('activo', true),
  ]);
  return {
    productos: comprobar(productos, 'los productos') as Producto[],
    presentaciones: comprobar(presentaciones, 'las presentaciones'),
    precios: comprobar(precios, 'los precios'),
    apagadas: comprobar(apagadas, 'las formas que no se venden'),
  };
}

/** El precio del menu: el propio del producto o, si no tiene, el de la categoria. */
function precioDe(precios: Precio[], productoId: string, presentacionId: string): number | null {
  const deLaPresentacion = precios.filter((p) => p.presentacion_id === presentacionId);
  const propio = deLaPresentacion.find((p) => p.producto_id === productoId);
  return (propio ?? deLaPresentacion.find((p) => p.producto_id === null))?.monto_centavos ?? null;
}

function presentacionConCosto(
  menu: Menu,
  costos: Costo[],
  productoId: string,
  presentacion: Presentacion,
  margenes: Margenes,
): PresentacionConCosto {
  const costo = costos.find(
    (c) => c.producto_id === productoId && c.presentacion_id === presentacion.id,
  );
  const estado = (costo?.estado ?? 'sin_receta') as EstadoDelCosto;
  const precio = precioDe(menu.precios, productoId, presentacion.id);
  const fila = filaDeCosto({ costo: costo?.costo_centavos ?? null, precio, estado }, margenes);
  const { id: presentacionId, nombre, unidades, gramos } = presentacion;
  return { presentacionId, nombre, unidades, gramos, estado, ...fila };
}

function armarProducto(menu: Menu, costos: Costo[], producto: Producto, margenes: Margenes) {
  const suyas = menu.presentaciones
    .filter((p) => p.categoria_id === producto.categoria_id)
    .sort((a, b) => a.orden - b.orden);
  const vende = sinLasApagadas(suyas, menu.apagadas, producto.id);
  return {
    productoId: producto.id,
    producto: producto.nombre,
    categoria: producto.categorias?.nombre ?? '',
    categoriaOrden: producto.categorias?.orden ?? 0,
    presentaciones: vende.map((p) => presentacionConCosto(menu, costos, producto.id, p, margenes)),
  };
}

/** Cada producto activo con el costo de cada presentacion. Solo el admin activo recibe algo. */
export async function listarCostos(
  cliente: Cliente,
  filtros: FiltrosDeCostos,
): Promise<ProductoConCosto[]> {
  const costos = comprobar(await cliente.rpc('costos_de_productos'), 'los costos') as Costo[];
  if (costos.length === 0) return [];
  const [menu, margenes] = await Promise.all([leerMenu(cliente), margenesDelLocal(cliente)]);
  const filas = menu.productos.map((producto) => armarProducto(menu, costos, producto, margenes));
  return filtrarCostos(filas, filtros);
}

/** Los productos con alguna presentacion debajo del recargo minimo, por nombre: el aviso de Inicio. */
export async function productosDebajoDelMinimo(cliente: Cliente): Promise<string[]> {
  return (await listarCostos(cliente, { filtro: 'debajo', q: '' })).map((fila) => fila.producto);
}
