import type { Cliente } from '../supabase/cliente';
import { todas } from '../supabase/todas';
import type { ControlLeido } from './controles';
import {
  anotadoYSacado,
  movimientoDeLaBase,
  type AnotadoYSacado,
  type FilaDeMovimiento,
  type MovimientoDelTurno,
} from './movimientos';
import type { HorasDeCierre, Turno } from './turnos';

function comprobar<T>(
  respuesta: { data: T | null; error: { message: string } | null },
  que: string,
) {
  if (respuesta.error) throw new Error(`No pudimos leer ${que}: ${respuesta.error.message}`);
  return respuesta.data as T;
}

export type TurnoPendiente = { fecha: string; turno: Turno };

/** Los turnos con ventas en la caja y sin cierre, ya pasada su hora; solo el admin. */
export async function turnosPendientes(
  cliente: Cliente,
  desde: string,
  hasta: string,
): Promise<TurnoPendiente[]> {
  const respuesta = await cliente.rpc('cierres_turnos_pendientes', { desde, hasta });
  return comprobar(respuesta, 'los turnos pendientes') as TurnoPendiente[];
}

/** Las horas de cierre de cada turno, como HH:MM. */
export async function horasDeCierreDelLocal(cliente: Cliente): Promise<HorasDeCierre> {
  const respuesta = await cliente
    .from('configuracion_de_caja')
    .select('hora_cierre_mediodia, hora_cierre_noche')
    .single();
  const fila = comprobar(respuesta, 'las horas de cierre');
  return {
    mediodia: fila.hora_cierre_mediodia.slice(0, 5),
    noche: fila.hora_cierre_noche.slice(0, 5),
  };
}

export type ResumenDePostergaciones = { veces: number; minutos: number; primera: string };

/** Cuántas veces se postergó el cierre de un turno y por cuánto; nulo si nunca. */
export async function postergacionesDelCierre(
  cliente: Cliente,
  fecha: string,
  turno: Turno,
): Promise<ResumenDePostergaciones | null> {
  const respuesta = await cliente
    .from('postergaciones_de_cierre')
    .select('desde, hasta')
    .eq('fecha', fecha)
    .eq('turno', turno)
    .order('desde');
  const filas = comprobar(respuesta, 'las postergaciones');
  if (filas.length === 0) return null;
  const ms = filas.reduce((suma, f) => suma + Date.parse(f.hasta) - Date.parse(f.desde), 0);
  return { veces: filas.length, minutos: Math.round(ms / 60_000), primera: filas[0]!.desde };
}

/**
 * Lo anotado en el turno (retiros, ingresos y gastos) que todavia no esta en un cierre. Sin fecha ni
 * turno, el turno de ahora (pedido 105).
 */
export async function movimientosDelTurno(
  cliente: Cliente,
  fecha?: string,
  turno?: Turno,
): Promise<MovimientoDelTurno[]> {
  const respuesta = await cliente.rpc('caja_movimientos_del_turno', {
    la_fecha: fecha,
    el_turno: turno,
  });
  const filas = comprobar(respuesta, 'lo anotado en el turno') as unknown as FilaDeMovimiento[];
  return filas.map(movimientoDeLaBase);
}

// El motivo con que la base anula lo que se anoto en el turno y se saco al guardar el cierre.
const MOTIVO_DE_SACARLO = 'Se saco al guardar el cierre de caja';

type Persona = { nombre: string } | null;

async function movimientosSacados(cliente: Cliente, fecha: string, turno: Turno) {
  const respuesta = await cliente
    .from('movimientos_de_caja')
    .select(
      'tipo, detalle, monto_centavos, persona:perfiles!movimientos_de_caja_creado_por_fkey(nombre)',
    )
    .eq('fecha', fecha)
    .eq('turno', turno)
    .eq('anulado', true)
    .eq('motivo_anulacion', MOTIVO_DE_SACARLO)
    .order('fecha_creacion');
  const filas = comprobar(respuesta, 'lo que se sacó del cierre') as unknown as {
    tipo: 'retiro' | 'ingreso';
    detalle: string;
    monto_centavos: number;
    persona: Persona;
  }[];
  return filas.map((f) => ({ ...f, persona: f.persona?.nombre ?? null }));
}

async function gastosSacados(cliente: Cliente, fecha: string, turno: Turno) {
  const respuesta = await cliente
    .from('gastos')
    .select('descripcion, monto_centavos, persona:perfiles!gastos_creado_por_fkey(nombre)')
    .eq('fecha', fecha)
    .eq('turno', turno)
    .eq('anotado_en_el_turno', true)
    .eq('anulado', true)
    .eq('motivo_anulacion', MOTIVO_DE_SACARLO)
    .order('fecha_creacion');
  const filas = comprobar(respuesta, 'los gastos que se sacaron del cierre') as unknown as {
    descripcion: string | null;
    monto_centavos: number;
    persona: Persona;
  }[];
  return filas.map((f) => ({ ...f, persona: f.persona?.nombre ?? null }));
}

/** Lo que se anotó en el turno y no quedó en su cierre: lo ve el admin en el detalle (pedido 105). */
export async function anotadoYSacadoDelTurno(
  cliente: Cliente,
  fecha: string,
  turno: Turno,
): Promise<AnotadoYSacado[]> {
  const [movimientos, gastos] = await Promise.all([
    movimientosSacados(cliente, fecha, turno),
    gastosSacados(cliente, fecha, turno),
  ]);
  return anotadoYSacado(movimientos, gastos);
}

/** Las categorias de gasto que puede elegir quien anota desde la caja: sin la de sistema. */
export async function categoriasDeGastoParaCaja(
  cliente: Cliente,
): Promise<{ id: string; nombre: string }[]> {
  const respuesta = await cliente.rpc('caja_categorias_de_gasto');
  return comprobar(respuesta, 'las categorías de gasto');
}

/**
 * Lo anotado por tipo en los cierres del rango y lo cargado de cada tipo en su turno. Por tandas:
 * con tres tipos por cierre, un período largo no entra en una lectura.
 */
export async function controlesDelRango(
  cliente: Cliente,
  desde: string,
  hasta: string,
): Promise<ControlLeido[]> {
  return todas<ControlLeido>(
    (primera, ultima) =>
      cliente
        .rpc('cierres_controles', { desde, hasta })
        .order('cierre_id')
        .order('canal_id')
        .range(primera, ultima),
    'los controles por tipo',
  );
}
