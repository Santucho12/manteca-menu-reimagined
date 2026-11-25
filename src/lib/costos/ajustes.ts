import type { Cliente } from '../supabase/cliente';
import { textoDeLaMedida } from './medida';

export type PresentacionParaAjustar = {
  id: string;
  nombre: string;
  /** Cuánto es, como lo dice el Menú («12 unidades», «250 g»), o null si no lo dice. */
  medida: string | null;
  agregadoCentavos: number;
};
export type CategoriaParaAjustar = {
  id: string;
  nombre: string;
  presentaciones: PresentacionParaAjustar[];
};

type Fila = {
  id: string;
  nombre: string;
  orden: number;
  activo: boolean;
  unidades: number | null;
  gramos: number | null;
  costos_de_presentacion: { agregado_centavos: number } | null;
};

const COLUMNAS =
  'id, nombre, presentaciones(id, nombre, orden, activo, unidades, gramos, costos_de_presentacion(agregado_centavos))';

function presentacionesDe(filas: Fila[]): PresentacionParaAjustar[] {
  return filas
    .filter((p) => p.activo)
    .sort((a, b) => a.orden - b.orden)
    .map((p) => ({
      id: p.id,
      nombre: p.nombre,
      medida: textoDeLaMedida(p),
      agregadoCentavos: p.costos_de_presentacion?.agregado_centavos ?? 0,
    }));
}

/** Por categoria activa, sus presentaciones con la medida del Menu y el agregado de Costos. */
export async function presentacionesParaAjustar(cliente: Cliente): Promise<CategoriaParaAjustar[]> {
  const { data, error } = await cliente
    .from('categorias')
    .select(COLUMNAS)
    .eq('activo', true)
    .order('orden');
  if (error) throw new Error(`No pudimos leer las presentaciones: ${error.message}`);
  return data.map((c) => ({
    id: c.id,
    nombre: c.nombre,
    presentaciones: presentacionesDe(c.presentaciones as Fila[]),
  }));
}
