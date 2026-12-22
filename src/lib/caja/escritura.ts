import { exito, fallo, type Resultado } from '../resultado';
import type { Cliente } from '../supabase/cliente';
import { cierreParaLaBase, type DatosDeCierre } from './esquemas';
import { movimientoParaLaBase, type DatosDeMovimiento } from './movimientos';
import type { HorasDeCierre } from './turnos';

export const MENSAJES_DE_CAJA = {
  sinPermiso: 'No tenés permiso para hacer esto.',
  noDisponible: 'Ese cierre no está disponible. Recargá la página.',
  diaFuturo: 'No se puede cargar el cierre de un día que todavía no llegó.',
  turnoRepetido:
    'Ya hay un cierre cargado para ese turno. Si está mal, lo corrige el encargado o un administrador desde el control de cierres.',
  primeroElMediodia: 'Primero cargá el cierre del mediodía.',
  tipoSinControl: 'Uno de los tipos de venta ya no se controla en el cierre. Recargá la página.',
  anulado: 'Este cierre está anulado y ya no se puede cambiar.',
  cajaCerrada: 'La caja de hoy ya está cerrada.',
  turnoConCierre: 'El turno ya cerró: se corrige editando el cierre.',
  loAnotadoCambio: 'Lo anotado en el turno cambió. Recargá la página y volvé a intentar.',
  yaAnulado: 'Eso ya estaba anulado.',
  anotadoHaceUnDia: 'Se anotó sin internet hace más de un día: cargalo en el cierre de ese turno.',
  categoria: 'Esa categoría ya no está disponible. Recargá la página.',
  sinMotivo: 'Escribí el motivo de la anulación.',
  generico: 'No pudimos guardarlo. Revisá los datos e intentá de nuevo.',
} as const;

const POR_CODIGO: Record<string, string> = {
  '42501': MENSAJES_DE_CAJA.sinPermiso,
  PC301: MENSAJES_DE_CAJA.diaFuturo,
  PC302: MENSAJES_DE_CAJA.turnoRepetido,
  PC309: MENSAJES_DE_CAJA.primeroElMediodia,
  PC311: MENSAJES_DE_CAJA.tipoSinControl,
  PC303: MENSAJES_DE_CAJA.anulado,
  PC304: MENSAJES_DE_CAJA.sinMotivo,
  PC313: MENSAJES_DE_CAJA.cajaCerrada,
  PC318: MENSAJES_DE_CAJA.turnoConCierre,
  PC319: MENSAJES_DE_CAJA.loAnotadoCambio,
  PC320: MENSAJES_DE_CAJA.yaAnulado,
  PC321: MENSAJES_DE_CAJA.anotadoHaceUnDia,
  PG201: MENSAJES_DE_CAJA.categoria,
};

/** Lo que se le dice a la persona cuando la base rechaza algo de la caja, según el código. */
export const mensajeDe = (error: { code?: string }) =>
  POR_CODIGO[error.code ?? ''] ?? MENSAJES_DE_CAJA.generico;

/** Guarda el cierre con sus retiros y sus gastos de una vez; queda a nombre de la sesion. */
export async function guardarCierre(
  cliente: Cliente,
  datos: DatosDeCierre,
): Promise<Resultado<{ id: string }>> {
  const { data, error } = await cliente.rpc('cierres_guardar', { datos: cierreParaLaBase(datos) });
  return error ? fallo(mensajeDe(error)) : exito({ id: data });
}

/** Cambia lo declarado, los retiros y los gastos de caja de un cierre sin anular. */
export async function editarCierre(
  cliente: Cliente,
  id: string,
  datos: DatosDeCierre,
): Promise<Resultado> {
  const { error } = await cliente.rpc('cierres_editar', {
    el_id: id,
    datos: cierreParaLaBase(datos),
  });
  return error ? fallo(mensajeDe(error)) : exito(undefined);
}

// RLS no da error si el cierre no es del local o quien pide no es admin: se comprueba que
// haya cambiado una fila.
async function anular(cliente: Cliente, id: string, motivo: string): Promise<Resultado> {
  const { data, error } = await cliente
    .from('cierres_de_caja')
    .update({ anulado: true, motivo_anulacion: motivo })
    .eq('id', id)
    .select('id');
  if (error) return fallo(mensajeDe(error));
  return data.length === 1 ? exito(undefined) : fallo(MENSAJES_DE_CAJA.noDisponible);
}

/** Anular deja libre el dia y anula los gastos que salieron del cierre. */
export function anularCierre(cliente: Cliente, id: string, motivo: string) {
  return anular(cliente, id, motivo);
}

export async function cambiarTolerancia(cliente: Cliente, centavos: number): Promise<Resultado> {
  const { data, error } = await cliente
    .from('configuracion_de_caja')
    .update({ tolerancia_centavos: centavos })
    .not('id', 'is', null)
    .select('id');
  if (error) return fallo(mensajeDe(error));
  return data.length === 1 ? exito(undefined) : fallo(MENSAJES_DE_CAJA.sinPermiso);
}

/** Desde qué monto la diferencia de un medio se avisa aparte en Inicio: la cambia solo el admin. */
export async function cambiarDiferenciaGrande(
  cliente: Cliente,
  centavos: number,
): Promise<Resultado> {
  const { data, error } = await cliente
    .from('configuracion_de_caja')
    .update({ diferencia_grande_centavos: centavos })
    .not('id', 'is', null)
    .select('id');
  if (error) return fallo(mensajeDe(error));
  return data.length === 1 ? exito(undefined) : fallo(MENSAJES_DE_CAJA.sinPermiso);
}

/** Las horas de cierre de cada turno: las cambia solo el admin, como la tolerancia. */
export async function cambiarHorasDeCierre(
  cliente: Cliente,
  horas: HorasDeCierre,
): Promise<Resultado> {
  const { data, error } = await cliente
    .from('configuracion_de_caja')
    .update({ hora_cierre_mediodia: horas.mediodia, hora_cierre_noche: horas.noche })
    .not('id', 'is', null)
    .select('id');
  if (error) return fallo(mensajeDe(error));
  return data.length === 1 ? exito(undefined) : fallo(MENSAJES_DE_CAJA.sinPermiso);
}

/** Anota un retiro, ingreso o gasto en el turno abierto de la caja (pedido 105). */
export async function anotarMovimiento(
  cliente: Cliente,
  datos: DatosDeMovimiento,
): Promise<Resultado<{ id: string }>> {
  const { data, error } = await cliente.rpc('caja_anotar_movimiento', {
    datos: movimientoParaLaBase(datos),
  });
  return error ? fallo(mensajeDe(error)) : exito({ id: data });
}

/** Anula un retiro, ingreso o gasto anotado antes de que cierre el turno. */
export async function anularMovimiento(
  cliente: Cliente,
  id: string,
  motivo: string,
): Promise<Resultado> {
  const { error } = await cliente.rpc('caja_anular_movimiento', {
    el_id: id,
    el_motivo: motivo,
  });
  return error ? fallo(mensajeDe(error)) : exito(undefined);
}
