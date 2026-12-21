import type { Cliente } from '../supabase/cliente';

export type RenglonConReceta = {
  insumo_id: string;
  recetas: {
    id: string;
    activo: boolean;
    producto_id: string;
    productos: { nombre: string; activo: boolean } | null;
    presentaciones: { nombre: string } | null;
  } | null;
};
export type RenglonEnPreparacion = {
  insumo_id: string;
  preparacion: { id: string; nombre: string; activo: boolean } | null;
};
/** Dónde está un insumo: en recetas de productos y dentro de preparaciones (pedido 242). */
export type RenglonesEnUso = {
  recetas: RenglonConReceta[];
  preparaciones: RenglonEnPreparacion[];
};
/** Sin enlace, el producto está desactivado y no tiene ficha en Costos. */
export type UsoDelInsumo = { id: string; nombre: string; detalle: string; enlace: string | null };

const DE_RECETA =
  'insumo_id, recetas(id, activo, producto_id, productos(nombre, activo), presentaciones(nombre))';
const DE_PREPARACION =
  'insumo_id, preparacion:insumos!renglones_de_preparacion_preparacion_id_fkey(id, nombre, activo)';

const recetasEnUso = (r: RenglonesEnUso) => r.recetas.filter((f) => f.recetas?.activo);
const preparacionesEnUso = (r: RenglonesEnUso) =>
  r.preparaciones.filter((f) => f.preparacion?.activo);

/** En cuantas recetas activas esta cada insumo, contando las preparaciones. */
export function recetasPorInsumo(renglones: RenglonesEnUso): Map<string, number> {
  const pares = [
    ...recetasEnUso(renglones).map((f) => [f.insumo_id, f.recetas!.id] as const),
    ...preparacionesEnUso(renglones).map((f) => [f.insumo_id, f.preparacion!.id] as const),
  ];
  const conteo = new Map<string, Set<string>>();
  for (const [insumo, receta] of pares) {
    conteo.set(insumo, (conteo.get(insumo) ?? new Set<string>()).add(receta));
  }
  return new Map([...conteo].map(([insumo, suyas]) => [insumo, suyas.size]));
}

function usoEnReceta({ recetas }: RenglonConReceta): UsoDelInsumo {
  const { id, producto_id, productos, presentaciones } = recetas!;
  const nombre = productos?.nombre ?? '';
  if (!productos?.activo) return { id, nombre, detalle: 'Producto desactivado', enlace: null };
  const propia = presentaciones && `Receta propia de ${presentaciones.nombre}`;
  const enlace = `/admin/costos/productos/${producto_id}`;
  return { id, nombre, detalle: propia ?? 'Receta del producto', enlace };
}

function usoEnPreparacion({ preparacion }: RenglonEnPreparacion): UsoDelInsumo {
  const { id, nombre } = preparacion!;
  return { id, nombre, detalle: 'Preparación', enlace: `/admin/costos/preparaciones/${id}` };
}

/** Los productos cuya receta lo usa y las preparaciones que lo llevan. */
export function usosDelInsumo(renglones: RenglonesEnUso): UsoDelInsumo[] {
  return [
    ...recetasEnUso(renglones).map(usoEnReceta),
    ...preparacionesEnUso(renglones).map(usoEnPreparacion),
  ];
}

type Tabla = 'renglones_de_receta' | 'renglones_de_preparacion';

async function leer(cliente: Cliente, tabla: Tabla, columnas: string, insumos: string[]) {
  const { data, error } = await cliente
    .from(tabla)
    .select(columnas)
    .eq('activo', true)
    .in('insumo_id', insumos);
  if (error) throw new Error(`No pudimos leer las recetas: ${error.message}`);
  return data as unknown;
}

/** Los renglones activos que llevan estos insumos, con su receta o su preparación. */
export async function usosDeInsumos(cliente: Cliente, insumos: string[]): Promise<RenglonesEnUso> {
  if (insumos.length === 0) return { recetas: [], preparaciones: [] };
  const [recetas, preparaciones] = await Promise.all([
    leer(cliente, 'renglones_de_receta', DE_RECETA, insumos),
    leer(cliente, 'renglones_de_preparacion', DE_PREPARACION, insumos),
  ]);
  return {
    recetas: recetas as RenglonConReceta[],
    preparaciones: preparaciones as RenglonEnPreparacion[],
  };
}
