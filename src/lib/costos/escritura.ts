import { exito, fallo, type Resultado } from '../resultado';
import type { Cliente } from '../supabase/cliente';
import {
  agregadoParaLaBase,
  recetaParaLaBase,
  type DatosDeAgregado,
  type DatosDePackaging,
  type DatosDeMargenes,
  type DatosDeReceta,
} from './esquemas';

export const MENSAJES_DE_COSTOS: Record<string, string> = {
  '42501': 'No tenés permiso para hacer esto.',
  PK300: 'No tenés permiso para hacer esto.',
  PK301: 'Ese producto, esa presentación o ese insumo ya no están disponibles. Recargá la página.',
  PK302: 'Un insumo está desactivado: reactivalo en Materia prima o sacalo de la receta.',
  PK303: 'Un insumo está dos veces en la receta.',
  PK304: 'Agregá al menos un insumo.',
  PK305: 'Esa presentación ya usa la receta del producto. Recargá la página.',
  // Lo frena la misma regla que en Materia prima: sus cantidades cambiarían de sentido (pedido 242).
  PI303:
    'Ya está en una receta: no se puede cambiar en qué se mide. Armala como una preparación nueva.',
  PK306: 'Una preparación no puede llevarse a sí misma.',
};
const GENERICO = 'No pudimos guardarlo. Revisá los datos e intentá de nuevo.';

export const mensajeDe = (error: { code?: string | null }) =>
  MENSAJES_DE_COSTOS[error.code ?? ''] ?? GENERICO;

/** La receta entera, en una transaccion de la base. */
export async function guardarReceta(cliente: Cliente, datos: DatosDeReceta): Promise<Resultado> {
  const { error } = await cliente.rpc('recetas_guardar', { datos: recetaParaLaBase(datos) });
  return error ? fallo(mensajeDe(error)) : exito(undefined);
}

type Escritura = PromiseLike<{ data: unknown[] | null; error: { code?: string } | null }>;

// Primero se cambia la fila que ya existe; si no habia, se carga. Asi no hace falta permiso
// para reescribir la presentacion ni el local, que es lo que pediria un upsert.
async function cambiarOCargar(
  cambiar: () => Escritura,
  cargar: () => Escritura,
): Promise<Resultado> {
  const cambio = await cambiar();
  if (cambio.error) return fallo(mensajeDe(cambio.error));
  if ((cambio.data ?? []).length > 0) return exito(undefined);
  const carga = await cargar();
  return carga.error ? fallo(mensajeDe(carga.error)) : exito(undefined);
}

/** El agregado de una forma de venta (la caja de la docena). Cuánto es la forma lo dice el Menú. */
export function guardarAgregado(cliente: Cliente, presentacionId: string, datos: DatosDeAgregado) {
  const fila = agregadoParaLaBase(datos);
  const tabla = 'costos_de_presentacion';
  return cambiarOCargar(
    () => cliente.from(tabla).update(fila).eq('presentacion_id', presentacionId).select('id'),
    () =>
      cliente
        .from(tabla)
        .insert({ presentacion_id: presentacionId, ...fila })
        .select('id'),
  );
}

/** El packaging de todas las formas de una categoría; corta en la primera que no se guarda. */
export async function guardarPackagingDeCategoria(cliente: Cliente, datos: DatosDePackaging) {
  for (const { presentacionId, ...agregado } of datos.formas) {
    const resultado = await guardarAgregado(cliente, presentacionId, agregado);
    if (!resultado.ok) return resultado;
  }
  return exito(undefined);
}

export function guardarMargenes(cliente: Cliente, datos: DatosDeMargenes) {
  const fila = {
    recargo_objetivo_porcentaje: datos.objetivo,
    recargo_minimo_porcentaje: datos.minimo,
  };
  const tabla = 'configuracion_de_costos';
  // RLS deja ver solo la fila del local de la sesion: el update sin filtro toca solo esa.
  return cambiarOCargar(
    () => cliente.from(tabla).update(fila).not('id', 'is', null).select('id'),
    () => cliente.from(tabla).insert(fila).select('id'),
  );
}

/** La presentacion deja su receta propia y vuelve a usar la del producto. */
export async function usarLaRecetaDelProducto(
  cliente: Cliente,
  productoId: string,
  presentacionId: string,
): Promise<Resultado> {
  const { error } = await cliente.rpc('recetas_usar_la_del_producto', {
    el_producto: productoId,
    la_presentacion: presentacionId,
  });
  return error ? fallo(mensajeDe(error)) : exito(undefined);
}
