import { diaEnArgentina } from '../fechas';
import { todas } from '../supabase/todas';
import { sumarDias } from '../reportes/periodos';
import type { Cliente } from '../supabase/cliente';
import {
  insumosSinPrecio,
  type CompraDeInsumo,
  type DatosDeMateriaPrima,
  type PedidoPendiente,
  type UnionDeInsumo,
} from './casosDeMateriaPrima';

// Lo que Inicio lee para avisar de Materia prima (pedido 120). Todo con la sesion: la RLS deja
// leerlo solo al admin. Se pide por tandas, porque Supabase corta en 1000 filas sin avisar.

// La compra anterior de un insumo puede ser vieja, pero no hace falta mirar toda la historia.
const DIAS_DE_COMPRAS = 730;

const instante = (texto: string) => diaEnArgentina(new Date(texto));

type InsumoLeido = { id: string; nombre: string; activo: boolean; es_preparacion: boolean };

async function insumos(cliente: Cliente): Promise<DatosDeMateriaPrima['insumos']> {
  const filas = await todas<InsumoLeido>((desde, hasta) =>
    cliente
      .from('insumos')
      .select('id, nombre, activo, es_preparacion')
      .order('nombre')
      .order('id')
      .range(desde, hasta),
  );
  return filas.map(({ es_preparacion, ...resto }) => ({ ...resto, esPreparacion: es_preparacion }));
}

async function usos(cliente: Cliente): Promise<DatosDeMateriaPrima['usos']> {
  const filas = await todas<{ insumo_id: string; receta_id: string }>((desde, hasta) =>
    cliente
      .from('renglones_de_receta')
      .select('insumo_id, receta_id, recetas!inner(activo, productos!inner(activo))')
      .eq('activo', true)
      .eq('recetas.activo', true)
      .eq('recetas.productos.activo', true)
      .order('id')
      .range(desde, hasta),
  );
  return filas.map((f) => ({ insumoId: f.insumo_id, recetaId: f.receta_id }));
}

async function sinCosto(cliente: Cliente): Promise<string[]> {
  const filas = await todas<{ insumo_id: string; origen: string | null }>((desde, hasta) =>
    cliente.rpc('costo_de_insumos').order('insumo_id').range(desde, hasta),
  );
  return filas.filter((f) => f.origen === null).map((f) => f.insumo_id);
}

type RenglonLeido = {
  forma_de_compra_id: string;
  precio_unitario_centavos: number;
  compra_id: string;
  fecha_creacion: string;
  formas_de_compra: { insumo_id: string; contenido: number };
  compras: { fecha: string; fecha_creacion: string; proveedor_id: string };
};

const COLUMNAS_DE_RENGLON =
  'forma_de_compra_id, precio_unitario_centavos, compra_id, fecha_creacion, formas_de_compra!inner(insumo_id, contenido), compras!inner(fecha, fecha_creacion, estado, anulado, proveedor_id)';

const aCompra = (r: RenglonLeido): CompraDeInsumo => ({
  insumoId: r.formas_de_compra.insumo_id,
  contenido: r.formas_de_compra.contenido,
  formaId: r.forma_de_compra_id,
  proveedorId: r.compras.proveedor_id,
  compraId: r.compra_id,
  fecha: r.compras.fecha,
  orden: `${r.compras.fecha_creacion} ${r.fecha_creacion}`,
  precioCentavos: r.precio_unitario_centavos,
});

// Las mismas que cuentan para el costo: recibidas, sin anular, con precio y que llegaron.
async function compras(cliente: Cliente, hoy: string): Promise<CompraDeInsumo[]> {
  const filas = await todas<RenglonLeido>((desde, hasta) =>
    cliente
      .from('renglones_de_compra')
      .select(COLUMNAS_DE_RENGLON)
      .gt('precio_unitario_centavos', 0)
      .gt('cantidad', 0)
      .eq('compras.estado', 'recibida')
      .eq('compras.anulado', false)
      .gte('compras.fecha', sumarDias(hoy, -DIAS_DE_COMPRAS))
      .order('id')
      .range(desde, hasta),
  );
  return filas.map(aCompra);
}

type UnionLeida = {
  proveedor_id: string;
  forma_de_compra_id: string;
  precio_referencia_centavos: number | null;
  fecha_del_precio: string;
  proveedores: { nombre: string };
  formas_de_compra: { insumo_id: string; contenido: number };
};

const COLUMNAS_DE_UNION =
  'proveedor_id, forma_de_compra_id, precio_referencia_centavos, fecha_del_precio, proveedores!inner(nombre, activo), formas_de_compra!inner(insumo_id, contenido, activo)';

const aUnion = (u: UnionLeida): UnionDeInsumo => ({
  insumoId: u.formas_de_compra.insumo_id,
  contenido: u.formas_de_compra.contenido,
  formaId: u.forma_de_compra_id,
  proveedorId: u.proveedor_id,
  proveedor: u.proveedores.nombre,
  referenciaCentavos: u.precio_referencia_centavos,
  cambiada: instante(u.fecha_del_precio),
});

async function uniones(cliente: Cliente): Promise<UnionDeInsumo[]> {
  const filas = await todas<UnionLeida>((desde, hasta) =>
    cliente
      .from('proveedores_de_formas')
      .select(COLUMNAS_DE_UNION)
      .eq('activo', true)
      .eq('proveedores.activo', true)
      .eq('formas_de_compra.activo', true)
      .order('id')
      .range(desde, hasta),
  );
  return filas.map(aUnion);
}

type PedidoLeido = {
  proveedor_id: string;
  fecha_creacion: string;
  proveedores: { nombre: string } | null;
};

async function pedidos(cliente: Cliente): Promise<PedidoPendiente[]> {
  const filas = await todas<PedidoLeido>((desde, hasta) =>
    cliente
      .from('compras')
      .select('proveedor_id, fecha_creacion, proveedores(nombre)')
      .eq('estado', 'pedida')
      .eq('anulado', false)
      .order('id')
      .range(desde, hasta),
  );
  return filas.map((p) => ({
    proveedorId: p.proveedor_id,
    proveedor: p.proveedores?.nombre ?? '',
    dia: instante(p.fecha_creacion),
  }));
}

/** Los ids de los insumos sin precio que se usan en recetas: el filtro de Materia prima. */
export async function idsSinPrecioEnRecetas(cliente: Cliente): Promise<string[]> {
  const [i, u, s] = await Promise.all([insumos(cliente), usos(cliente), sinCosto(cliente)]);
  return insumosSinPrecio({ insumos: i, usos: u, sinCosto: s }).map((insumo) => insumo.id);
}

/** Todo a la vez: cada viaje a la base suma tiempo. */
export async function leerMateriaPrima(
  cliente: Cliente,
  hoy: string,
): Promise<DatosDeMateriaPrima> {
  const [i, u, s, c, v, p] = await Promise.all([
    insumos(cliente),
    usos(cliente),
    sinCosto(cliente),
    compras(cliente, hoy),
    uniones(cliente),
    pedidos(cliente),
  ]);
  return { insumos: i, usos: u, sinCosto: s, compras: c, uniones: v, pedidos: p };
}
