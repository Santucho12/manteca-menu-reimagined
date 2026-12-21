import { exito, fallo, type Resultado } from '../resultado';
import type { Cliente } from '../supabase/cliente';
import { todas } from '../supabase/todas';
import {
  precioDeUnionParaLaBase,
  unionesParaLaBase,
  type DatosDePrecioDeUnion,
  type DatosDeUnionesNuevas,
} from './loQueLeCompras';

/** Lo que se le compra a un proveedor: una forma de compra de un insumo y su precio. */
export type UnionDelProveedor = {
  unionId: string;
  formaId: string;
  insumoId: string;
  insumo: string;
  comoSeCompra: string;
  contenido: number;
  unidad: 'g' | 'ml' | 'unidad';
  referenciaCentavos: number | null;
  activo: boolean;
};
export type FormaParaUnir = { id: string; insumo: string; comoSeCompra: string };

type UnionLeida = {
  id: string;
  precio_referencia_centavos: number | null;
  activo: boolean;
  formas_de_compra: {
    id: string;
    como_se_compra: string;
    contenido: number;
    insumos: { id: string; nombre: string; unidad_de_uso: UnionDelProveedor['unidad'] };
  };
};

const COLUMNAS =
  'id, precio_referencia_centavos, activo, formas_de_compra!inner(id, como_se_compra, contenido, insumos!inner(id, nombre, unidad_de_uso))';

const unionDe = (u: UnionLeida): UnionDelProveedor => ({
  unionId: u.id,
  formaId: u.formas_de_compra.id,
  insumoId: u.formas_de_compra.insumos.id,
  insumo: u.formas_de_compra.insumos.nombre,
  comoSeCompra: u.formas_de_compra.como_se_compra,
  contenido: u.formas_de_compra.contenido,
  unidad: u.formas_de_compra.insumos.unidad_de_uso,
  referenciaCentavos: u.precio_referencia_centavos,
  activo: u.activo,
});

// Primero lo que se le compra hoy, por insumo y presentacion.
const orden = (a: UnionDelProveedor, b: UnionDelProveedor) =>
  Number(b.activo) - Number(a.activo) ||
  a.insumo.localeCompare(b.insumo, 'es') ||
  a.comoSeCompra.localeCompare(b.comoSeCompra, 'es');

/** Todo lo que se le compra (o se le compraba) a este proveedor. Solo lo lee el admin activo. */
export async function loQueLeCompras(cliente: Cliente, proveedorId: string) {
  const { data, error } = await cliente
    .from('proveedores_de_formas')
    .select(COLUMNAS)
    .eq('proveedor_id', proveedorId)
    .limit(1000);
  if (error) throw new Error(`No pudimos leer lo que se le compra: ${error.message}`);
  return (data as unknown as UnionLeida[]).map(unionDe).sort(orden);
}

async function formasActivas(cliente: Cliente) {
  type Leida = { id: string; como_se_compra: string; insumos: { nombre: string } };
  const formas = await todas<Leida>((desde, hasta) =>
    cliente
      .from('formas_de_compra')
      .select('id, como_se_compra, insumos!inner(nombre, activo)')
      .eq('activo', true)
      .eq('insumos.activo', true)
      .order('id')
      .range(desde, hasta),
  );
  return formas.map((f) => ({
    id: f.id,
    insumo: f.insumos.nombre,
    comoSeCompra: f.como_se_compra,
  }));
}

/**
 * Las formas de compra activas que todavia no se le compran a este proveedor. Sin proveedor
 * (se esta cargando), todas.
 */
export async function formasParaUnir(cliente: Cliente, proveedorId?: string) {
  const [formas, suyas] = await Promise.all([
    formasActivas(cliente),
    proveedorId ? loQueLeCompras(cliente, proveedorId) : [],
  ]);
  const yaUnidas = new Set(suyas.map((u) => u.formaId));
  return formas
    .filter((f) => !yaUnidas.has(f.id))
    .sort(
      (a, b) =>
        a.insumo.localeCompare(b.insumo, 'es') ||
        a.comoSeCompra.localeCompare(b.comoSeCompra, 'es'),
    );
}

const MENSAJES: Record<string, string> = {
  '42501': 'No tenés permiso para hacer esto.',
  '23505': 'Ya le comprás eso a este proveedor.',
  PI301: 'Ese proveedor o esa forma de compra ya no está disponible. Recargá la página.',
  PI304: 'Esa forma de compra está desactivada: reactivala en Materia prima.',
  PI305: 'Reactivá primero el proveedor.',
};
const mensajeDe = (codigo?: string | null) =>
  MENSAJES[codigo ?? ''] ?? 'No pudimos guardarlo. Revisá los datos e intentá de nuevo.';

/** Varias de una vez: se guardan todas o ninguna. */
export async function crearUniones(
  cliente: Cliente,
  proveedorId: string,
  datos: DatosDeUnionesNuevas,
): Promise<Resultado> {
  const filas = unionesParaLaBase(proveedorId, datos);
  const { error } = await cliente.from('proveedores_de_formas').insert(filas);
  return error ? fallo(mensajeDe(error.code)) : exito(undefined);
}

type Cambio = ReturnType<typeof precioDeUnionParaLaBase> | { activo: boolean };

// RLS no da error si la fila no es del local: se comprueba que haya cambiado una.
async function cambiar(cliente: Cliente, id: string, cambios: Cambio): Promise<Resultado> {
  const { data, error } = await cliente
    .from('proveedores_de_formas')
    .update(cambios)
    .eq('id', id)
    .select('id');
  if (error) return fallo(mensajeDe(error.code));
  return data.length === 1 ? exito(undefined) : fallo(MENSAJES.PI301!);
}

export const editarPrecioDeUnion = (cliente: Cliente, id: string, datos: DatosDePrecioDeUnion) =>
  cambiar(cliente, id, precioDeUnionParaLaBase(datos));

export const cambiarEstadoDeUnion = (cliente: Cliente, id: string, activo: boolean) =>
  cambiar(cliente, id, { activo });
