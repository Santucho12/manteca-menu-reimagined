import { listarCostos, margenesDelLocal, type ProductoConCosto } from '../costos/consultas';
import { ventasPorProducto } from '../reportes/consultas';
import { todas } from '../supabase/todas';
import { productosDelReporte } from '../reportes/ventas';
import type { Cliente } from '../supabase/cliente';
import type { DatosDeMenu, ProductoDeCarta } from './casosDeMenu';
import { masVendidos, mesEnCurso } from './meses';

// Lo que Inicio lee para avisar del Menu (pedido 121): el mismo calculo de Costos y de Reportes,
// mas lo que esta a la vista en la carta. Todo con la sesion del admin.

type ProductoLeido = {
  id: string;
  visible: boolean;
  categoria_id: string;
  categorias: { visible: boolean; activo: boolean };
};

const productosLeidos = (cliente: Cliente) =>
  todas<ProductoLeido>((desde, hasta) =>
    cliente
      .from('productos')
      .select('id, visible, categoria_id, categorias!inner(visible, activo)')
      .eq('activo', true)
      .eq('categorias.activo', true)
      .order('id')
      .range(desde, hasta),
  );

const categoriasVisibles = (cliente: Cliente) =>
  todas<DatosDeMenu['categoriasVisibles'][number]>((desde, hasta) =>
    cliente
      .from('categorias')
      .select('id, nombre')
      .eq('activo', true)
      .eq('visible', true)
      .order('orden')
      .order('id')
      .range(desde, hasta),
  );

// Lo de una categoria desactivada no se vende ni se avisa.
function aCarta(costos: ProductoConCosto[], leidos: ProductoLeido[]): ProductoDeCarta[] {
  const porId = new Map(leidos.map((p) => [p.id, p]));
  return costos.flatMap((c) => {
    const p = porId.get(c.productoId);
    if (!p) return [];
    const enLaCarta = p.visible && p.categorias.visible;
    const { producto: nombre, categoria, presentaciones: formas } = c;
    return [{ id: p.id, nombre, categoriaId: p.categoria_id, categoria, enLaCarta, formas }];
  });
}

async function losMasVendidos(cliente: Cliente, hoy: string): Promise<string[]> {
  const ventas = await ventasPorProducto(cliente, mesEnCurso(hoy));
  return masVendidos(productosDelReporte(ventas)).map((p) => p.clave);
}

/** Todo a la vez: cada viaje a la base suma tiempo. Lo más vendido solo sirve para el recargo. */
export async function leerMenuParaAvisar(
  cliente: Cliente,
  hoy: string,
  conMargenes = true,
): Promise<DatosDeMenu> {
  const [costos, margenes, leidos, categorias, top] = await Promise.all([
    listarCostos(cliente, { filtro: 'todos', q: '' }),
    margenesDelLocal(cliente),
    productosLeidos(cliente),
    categoriasVisibles(cliente),
    conMargenes ? losMasVendidos(cliente, hoy) : [],
  ]);
  const productos = aCarta(costos, leidos);
  const { objetivo } = margenes;
  return { productos, categoriasVisibles: categorias, masVendidos: top, objetivo };
}
