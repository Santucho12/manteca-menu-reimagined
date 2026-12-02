import { fechaParaMostrar } from '../gastos/pantalla';
import type { Cliente } from '../supabase/cliente';
import { nombreDelTurno, type Turno } from './turnos';

/** El texto de Cargar cierre cuando el cierre que tocaba ya existe. */
export function textoDeCierreCargado(turno: Turno, fecha: string): string {
  const el = turno === 1 ? 'del' : 'de la';
  return `El cierre ${el} ${nombreDelTurno(turno)} del ${fechaParaMostrar(fecha).slice(0, 5)} ya está cargado.`;
}

/** El id del cierre sin anular de ese turno, o null si todavía no se cargó (o no lo ve quien mira). */
export async function cierreCargadoDe(
  cliente: Cliente,
  fecha: string,
  turno: Turno,
): Promise<string | null> {
  const { data, error } = await cliente
    .from('cierres_de_caja')
    .select('id')
    .eq('fecha', fecha)
    .eq('turno', turno)
    .eq('anulado', false)
    .maybeSingle();
  if (error) throw new Error(`No pudimos leer el cierre: ${error.message}`);
  return data?.id ?? null;
}
