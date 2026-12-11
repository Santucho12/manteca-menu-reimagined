import { exito, fallo, type Resultado } from '../resultado';
import type { Cliente } from '../supabase/cliente';
import { contenidoParaEditar } from '../materia-prima/esquemas';
import { comprobar } from './consultas';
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
};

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

type Leida = {
  id: string;
  nombre: string;
  unidad_de_uso: Unidad;
  rinde_preparacion: number;
  renglones: { insumo_id: string; cantidad: number; activo: boolean }[];
};

async function leerPreparaciones(cliente: Cliente, id?: string): Promise<Leida[]> {
  let consulta = cliente
    .from('insumos')
    .select(
      'id, nombre, unidad_de_uso, rinde_preparacion, ' +
        'renglones:renglones_de_preparacion!renglones_de_preparacion_preparacion_id_fkey(insumo_id, cantidad, activo)',
    )
    .eq('es_preparacion', true)
    .eq('activo', true)
    .order('nombre');
  if (id) consulta = consulta.eq('id', id);
  return comprobar(await consulta, 'las preparaciones') as unknown as Leida[];
}

async function costos(cliente: Cliente): Promise<Map<string, number | null>> {
  const filas = comprobar(await cliente.rpc('costo_de_insumos'), 'el costo de los insumos');
  return new Map(filas.map((f) => [f.insumo_id, f.costo_por_unidad]));
}

/** Las preparaciones del local, con lo que cuesta cada gramo, mililitro o unidad. */
export async function listarPreparaciones(cliente: Cliente): Promise<FilaDePreparacion[]> {
  const [leidas, costo] = await Promise.all([leerPreparaciones(cliente), costos(cliente)]);
  return leidas.map((p) => ({
    id: p.id,
    nombre: p.nombre,
    unidad: p.unidad_de_uso,
    rinde: Number(p.rinde_preparacion),
    costoPorUnidad: costo.get(p.id) ?? null,
    insumos: p.renglones.filter((r) => r.activo).length,
  }));
}

/** Lo que tiene una preparación, listo para el formulario. */
export async function preparacionParaEditar(
  cliente: Cliente,
  id: string,
): Promise<DatosDePreparacion | null> {
  if (!UUID.test(id)) return null;
  const [p] = await leerPreparaciones(cliente, id);
  if (!p) return null;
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
