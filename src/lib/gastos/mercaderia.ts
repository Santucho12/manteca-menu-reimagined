import type { Cliente } from '../supabase/cliente';
import type { TipoDeGasto } from './pantalla';

// Si el local no tuviera su Mercaderia marcada, «Solo la mercadería» no trae nada (y no todo).
const NINGUNA = '00000000-0000-0000-0000-000000000000';

/** La categoría de la mercadería del local, por su marca y no por el nombre (pedido 118). */
export async function idDeLaMercaderia(cliente: Cliente): Promise<string | null> {
  const { data, error } = await cliente
    .from('categorias_de_gasto')
    .select('id')
    .eq('es_mercaderia', true)
    .maybeSingle();
  if (error) throw new Error(`No pudimos leer la categoría de la mercadería: ${error.message}`);
  return data?.id ?? null;
}

type ConTipo = { tipo?: TipoDeGasto | null; categoriaId?: string | null };

/** «Solo la mercadería» es la categoría marcada: los demás filtros siguen igual. */
export async function conLaMercaderia<T extends ConTipo>(cliente: Cliente, filtros: T): Promise<T> {
  if (filtros.tipo !== 'mercaderia') return filtros;
  return { ...filtros, tipo: null, categoriaId: (await idDeLaMercaderia(cliente)) ?? NINGUNA };
}
