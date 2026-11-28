import type { Cliente } from '../supabase/cliente';
import type { OpcionDeCategoria } from './consultas';

// Las categorias y lo que espera categoria, aparte de consultas.ts para que entre en 300 lineas.

export type FilaDeCategoria = OpcionDeCategoria & { de_sistema: boolean; es_fija: boolean };

export type FilaParaClasificar = {
  id: string;
  fecha: string;
  descripcion: string | null;
  monto_centavos: number;
};

function comprobar<T>(
  respuesta: { data: T | null; error: { message: string } | null },
  que: string,
) {
  if (respuesta.error) throw new Error(`No pudimos leer ${que}: ${respuesta.error.message}`);
  return respuesta.data as T;
}

export async function listarCategorias(cliente: Cliente): Promise<FilaDeCategoria[]> {
  const respuesta = await cliente
    .from('categorias_de_gasto')
    .select('id, nombre, activo, pide_proveedor, es_mercaderia, de_sistema, es_fija')
    .order('activo', { ascending: false })
    .order('nombre');
  return comprobar(respuesta, 'las categorias');
}

async function idDeSinClasificar(cliente: Cliente): Promise<string | null> {
  const categoria = await cliente
    .from('categorias_de_gasto')
    .select('id')
    .eq('de_sistema', true)
    .maybeSingle();
  return comprobar(categoria, 'la categoria sin clasificar')?.id ?? null;
}

/** Los gastos de caja que esperan categoría, de cualquier mes, el más viejo primero. */
export async function paraClasificar(
  cliente: Cliente,
): Promise<{ categoriaId: string | null; gastos: FilaParaClasificar[] }> {
  const categoriaId = await idDeSinClasificar(cliente);
  if (!categoriaId) return { categoriaId, gastos: [] };
  const respuesta = await cliente
    .from('gastos')
    .select('id, fecha, descripcion, monto_centavos')
    .eq('categoria_id', categoriaId)
    .eq('anulado', false)
    .order('fecha')
    .order('id')
    .limit(100);
  return { categoriaId, gastos: comprobar(respuesta, 'los gastos para clasificar') };
}

/** Cuantos gastos de caja esperan categoria, y la categoria del sistema donde estan. */
export async function sinClasificar(
  cliente: Cliente,
): Promise<{ cantidad: number; categoriaId: string | null }> {
  const categoriaId = await idDeSinClasificar(cliente);
  if (!categoriaId) return { cantidad: 0, categoriaId };
  const { count, error } = await cliente
    .from('gastos')
    .select('id', { count: 'exact', head: true })
    .eq('categoria_id', categoriaId)
    .eq('anulado', false);
  if (error) throw new Error(`No pudimos contar los gastos sin clasificar: ${error.message}`);
  return { cantidad: count ?? 0, categoriaId };
}
