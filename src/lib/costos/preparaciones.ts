import { exito, fallo, type Resultado } from '../resultado';
import type { Cliente } from '../supabase/cliente';
import { contenidoParaEditar } from '../materia-prima/esquemas';
import { comprobar, type InsumoParaReceta } from './consultas';
import { preparacionParaLaBase, type DatosDePreparacion } from './esquemas';
import { mensajeDe } from './escritura';

type Unidad = 'g' | 'ml' | 'unidad';
export type FilaDePreparacion = {
  id: string;
  nombre: string;
  unidad: Unidad;
  rinde: number;
  /** En centavos por gramo, mililitro o unidad; nulo si un insumo no tiene precio. */
  costoPorUnidad: number | null;
  insumos: number;
  activa: boolean;
};
/** Una preparación para su pantalla: el formulario, si se ofrece en las recetas y lo apagado. */
export type FichaDePreparacion = {
  inicial: DatosDePreparacion;
  activa: boolean;
  /** Los insumos desactivados que ya lleva: los sigue usando, y se ven con su nombre. */
  apagados: InsumoParaReceta[];
};

const NO_DISPONIBLE = 'Esa preparación ya no está disponible. Recargá la página.';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** La preparación entera, en una transacción de la base (pedido 221). */
export async function guardarPreparacion(
  cliente: Cliente,
  datos: DatosDePreparacion,
): Promise<Resultado<{ id: string }>> {
  const { data, error } = await cliente.rpc('preparaciones_guardar', {
    datos: preparacionParaLaBase(datos),
  });
  return error ? fallo(mensajeDe(error)) : exito({ id: data as string });
}

/** Desactivada no se ofrece en las recetas; las que ya la llevan la siguen usando (pedido 242). */
export async function cambiarEstadoDePreparacion(
  cliente: Cliente,
  id: string,
  activo: boolean,
): Promise<Resultado> {
  const { data, error } = await cliente
    .from('insumos')
    .update({ activo })
    .eq('id', id)
    .eq('es_preparacion', true)
    .select('id');
  if (error) return fallo(mensajeDe(error));
  return data.length === 1 ? exito(undefined) : fallo(NO_DISPONIBLE);
}

type Comun = { id: string; nombre: string; unidad_de_uso: Unidad; activo: boolean };
type RenglonLeido = {
  insumo_id: string;
  cantidad: number;
  activo: boolean;
  insumo: Comun & { es_preparacion: boolean };
};
type Leida = Comun & { rinde_preparacion: number; renglones: RenglonLeido[] };

const COLUMNAS =
  'id, nombre, unidad_de_uso, rinde_preparacion, activo, ' +
  'renglones:renglones_de_preparacion!renglones_de_preparacion_preparacion_id_fkey(' +
  'insumo_id, cantidad, activo, insumo:insumos!renglones_de_preparacion_insumo_id_fkey(' +
  'id, nombre, unidad_de_uso, activo, es_preparacion))';

async function leerPreparaciones(cliente: Cliente, id?: string): Promise<Leida[]> {
  let consulta = cliente
    .from('insumos')
    .select(COLUMNAS)
    .eq('es_preparacion', true)
    .order('activo', { ascending: false })
    .order('nombre');
  if (id) consulta = consulta.eq('id', id);
  return comprobar(await consulta, 'las preparaciones') as unknown as Leida[];
}

async function costos(cliente: Cliente): Promise<Map<string, number | null>> {
  const filas = comprobar(await cliente.rpc('costo_de_insumos'), 'el costo de los insumos');
  return new Map(filas.map((f) => [f.insumo_id, f.costo_por_unidad]));
}

/** Las preparaciones del local, las desactivadas al final, con lo que cuesta cada gramo, mililitro o unidad. */
export async function listarPreparaciones(cliente: Cliente): Promise<FilaDePreparacion[]> {
  const [leidas, costo] = await Promise.all([leerPreparaciones(cliente), costos(cliente)]);
  return leidas.map((p) => ({
    id: p.id,
    nombre: p.nombre,
    unidad: p.unidad_de_uso,
    rinde: Number(p.rinde_preparacion),
    costoPorUnidad: costo.get(p.id) ?? null,
    insumos: p.renglones.filter((r) => r.activo).length,
    activa: p.activo,
  }));
}

function paraElFormulario(p: Leida): DatosDePreparacion {
  return {
    id: p.id,
    nombre: p.nombre,
    unidad: p.unidad_de_uso,
    rinde: contenidoParaEditar(Number(p.rinde_preparacion)),
    renglones: p.renglones
      .filter((r) => r.activo)
      .map((r) => ({ insumoId: r.insumo_id, cantidad: contenidoParaEditar(Number(r.cantidad)) })),
  };
}

const apagadosDe = (p: Leida): InsumoParaReceta[] =>
  p.renglones
    .filter((r) => r.activo && !r.insumo.activo)
    .map(({ insumo }) => ({
      id: insumo.id,
      nombre: `${insumo.nombre} (desactivado)`,
      unidad: insumo.unidad_de_uso,
      esPreparacion: insumo.es_preparacion,
    }));

/** La pantalla de una preparación, activa o no. Un id mal escrito no es un error: da 404. */
export async function fichaDePreparacion(
  cliente: Cliente,
  id: string,
): Promise<FichaDePreparacion | null> {
  if (!UUID.test(id)) return null;
  const [p] = await leerPreparaciones(cliente, id);
  if (!p) return null;
  return { inicial: paraElFormulario(p), activa: p.activo, apagados: apagadosDe(p) };
}
