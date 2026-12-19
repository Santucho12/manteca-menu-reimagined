import type { Json } from '../src/lib/supabase/tipos';
import { clienteSecretoDePruebas } from './clientes';
import { idDeCuentaDePrueba } from './consultas-de-prueba';
import type { RolDePrueba } from './cuentas';
import { asegurarLocalB, idDelLocalPrincipal } from './locales';

/**
 * Un dia viejo al azar: hay un cierre por dia y por local, y los tests corren en paralelo.
 * Los dias reales (hoy y los recientes) quedan para la prueba en vivo.
 */
export function diaLibre(): string {
  const desde = Date.UTC(2001, 0, 1);
  const hasta = Date.UTC(2019, 11, 31);
  const dia = new Date(desde + Math.floor(Math.random() * (hasta - desde)));
  return dia.toISOString().slice(0, 10);
}

/** Lo que manda la pantalla al guardar, con montos chicos y un retiro y un gasto. */
export function datosDeCierre(fecha: string, cambios: Record<string, Json> = {}): Json {
  return {
    fecha,
    fondo_inicial_centavos: 1000000,
    efectivo_centavos: 2500050,
    credito_centavos: 300000,
    debito_centavos: 200000,
    qr_centavos: 0,
    transferencia_centavos: 150000,
    queda_en_caja_centavos: 1000000,
    comentario: null,
    retiros: [{ monto_centavos: 500000, quien: 'Dueño' }],
    gastos: [{ monto_centavos: 120000, descripcion: 'Hielo' }],
    ...cambios,
  };
}

type SemillaDeCierre = {
  fecha?: string;
  otroLocal?: boolean;
  cargadoPor?: RolDePrueba;
  quedaEnCajaCentavos?: number;
  /** Lo declarado en tarjeta de credito (por defecto, nada). */
  creditoCentavos?: number;
  /** 1 es el Mediodia y 2 la Noche (por defecto, la Noche). */
  turno?: 1 | 2;
  anulado?: boolean;
};

async function filaDeCierre(fecha: string, semilla: SemillaDeCierre) {
  const local = semilla.otroLocal ? asegurarLocalB : idDelLocalPrincipal;
  return {
    local_id: await local(clienteSecretoDePruebas()),
    fecha,
    cargado_por: await idDeCuentaDePrueba(semilla.cargadoPor ?? 'caja'),
    fondo_inicial_centavos: 1000000,
    efectivo_centavos: 2000000,
    credito_centavos: semilla.creditoCentavos ?? 0,
    queda_en_caja_centavos: semilla.quedaEnCajaCentavos ?? 1000000,
    turno: semilla.turno ?? 2,
    ...(semilla.anulado ? { anulado: true, motivo_anulacion: 'Cierre de prueba anulado' } : {}),
  };
}

/** Un turno de ese dia sin cierre en el local principal, o null si los dos ya tienen. */
export async function turnoSinCierre(fecha: string): Promise<1 | 2 | null> {
  const secreto = clienteSecretoDePruebas();
  const { data, error } = await secreto
    .from('cierres_de_caja')
    .select('turno')
    .eq('local_id', await idDelLocalPrincipal(secreto))
    .eq('fecha', fecha)
    .eq('anulado', false);
  if (error) throw new Error(`No pude leer los cierres del dia: ${error.message}`);
  const cerrados = data.map((cierre) => cierre.turno);
  return ([1, 2] as const).find((turno) => !cerrados.includes(turno)) ?? null;
}

/** Un cierre escrito sin la funcion de guardar, sin retiros ni gastos. */
export async function sembrarCierre(
  semilla: SemillaDeCierre = {},
): Promise<{ id: string; fecha: string }> {
  const secreto = clienteSecretoDePruebas();
  const fecha = semilla.fecha ?? diaLibre();
  const fila = await filaDeCierre(fecha, semilla);
  const { data, error } = await secreto.from('cierres_de_caja').insert(fila).select('id').single();
  if (error) throw new Error(`No pude sembrar el cierre: ${error.message}`);
  return { id: data.id, fecha };
}

export async function cierreDe(id: string) {
  const { data, error } = await clienteSecretoDePruebas()
    .from('cierres_de_caja')
    .select('*')
    .eq('id', id)
    .single();
  if (error) throw new Error(`No pude leer el cierre ${id}: ${error.message}`);
  return data as Record<string, unknown>;
}

export async function gastosDelCierre(id: string) {
  const { data } = await clienteSecretoDePruebas()
    .from('gastos')
    .select(
      'id, monto_centavos, descripcion, medio_de_pago, anulado, fecha, creado_por, categoria_id',
    )
    .eq('cierre_id', id);
  return data ?? [];
}

/** Borra cierres de prueba con sus retiros, sus ingresos, sus gastos y su auditoria. */
export async function borrarCierres(ids: string[]) {
  const secreto = clienteSecretoDePruebas();
  const gastos = (await secreto.from('gastos').select('id').in('cierre_id', ids)).data ?? [];
  const retiros =
    (await secreto.from('retiros_de_caja').select('id').in('cierre_id', ids)).data ?? [];
  const ingresos =
    (await secreto.from('ingresos_de_caja').select('id').in('cierre_id', ids)).data ?? [];
  await secreto.from('gastos').delete().in('cierre_id', ids);
  await secreto.from('retiros_de_caja').delete().in('cierre_id', ids);
  await secreto.from('ingresos_de_caja').delete().in('cierre_id', ids);
  await secreto.from('controles_de_cierre').delete().in('cierre_id', ids);
  await secreto.from('cierres_de_caja').delete().in('id', ids);
  const todos = [
    ...ids,
    ...gastos.map((g) => g.id),
    ...retiros.map((r) => r.id),
    ...ingresos.map((i) => i.id),
  ];
  await secreto.from('auditoria').delete().in('registro_id', todos);
}

/** Borra lo que se anoto en un turno (retiros, ingresos y gastos anotados), con su auditoria. */
export async function borrarAnotados(movimientos: string[], gastos: string[]) {
  const secreto = clienteSecretoDePruebas();
  await secreto.from('movimientos_de_caja').delete().in('id', movimientos);
  await secreto.from('gastos').delete().in('id', gastos);
  await secreto
    .from('auditoria')
    .delete()
    .in('registro_id', [...movimientos, ...gastos]);
}

/** El dia siguiente a una fecha AAAA-MM-DD. */
export function diaSiguiente(fecha: string, dias = 1): string {
  return new Date(Date.parse(`${fecha}T12:00:00Z`) + dias * 86400000).toISOString().slice(0, 10);
}

/** Los cierres de esos dias en el local principal, tambien los cargados por pantalla. */
export async function idsDeCierresDe(fechas: string[]): Promise<string[]> {
  const secreto = clienteSecretoDePruebas();
  const { data } = await secreto
    .from('cierres_de_caja')
    .select('id')
    .eq('local_id', await idDelLocalPrincipal(secreto))
    .in('fecha', fechas);
  return (data ?? []).map((cierre) => cierre.id);
}

async function sinClasificarDe(local: string): Promise<string> {
  const { data, error } = await clienteSecretoDePruebas()
    .from('categorias_de_gasto')
    .select('id')
    .eq('local_id', local)
    .eq('de_sistema', true)
    .single();
  if (error) throw new Error('No encontre la categoria Sin clasificar: ' + error.message);
  return data.id;
}

type BaseDeSalida = { local_id: string; cierre_id: string };

// Lo que se paga con la caja entra sin clasificar: lo clasifica el admin despues.
async function gastoDeCaja(base: BaseDeSalida, fecha: string, descripcion: string) {
  return {
    ...base,
    fecha,
    categoria_id: await sinClasificarDe(base.local_id),
    monto_centavos: 120000,
    descripcion,
    medio_de_pago: 'efectivo_caja' as const,
  };
}

/** Un cierre de Caja con un retiro y un gasto de caja ('Hielo'), como los deja la pantalla. */
export async function sembrarCierreConSalidas(
  fecha: string,
  descripcion = 'Hielo',
): Promise<string> {
  const secreto = clienteSecretoDePruebas();
  const { id } = await sembrarCierre({ fecha });
  const base = { local_id: await idDelLocalPrincipal(secreto), cierre_id: id };
  const gasto = await gastoDeCaja(base, fecha, descripcion);
  const salidas = await Promise.all([
    secreto.from('retiros_de_caja').insert({ ...base, monto_centavos: 500000, quien: 'Dueño' }),
    secreto.from('gastos').insert(gasto),
  ]);
  const error = salidas.find((salida) => salida.error)?.error;
  if (error) throw new Error('No pude sembrar las salidas del cierre: ' + error.message);
  return id;
}

type SemillaDeDiaSinAbrir = { fecha: string; otroLocal?: boolean };

/** Un dia marcado como que el local no abrio, escrito sin la funcion de marcar. */
export async function sembrarDiaSinAbrir(semilla: SemillaDeDiaSinAbrir): Promise<void> {
  const secreto = clienteSecretoDePruebas();
  const local = semilla.otroLocal ? asegurarLocalB : idDelLocalPrincipal;
  const { error } = await secreto.from('dias_sin_abrir').insert({
    local_id: await local(secreto),
    fecha: semilla.fecha,
    marcado_por: await idDeCuentaDePrueba(semilla.otroLocal ? 'adminOtroLocal' : 'admin'),
  });
  if (error) throw new Error(`No pude sembrar el dia sin abrir: ${error.message}`);
}

/** La marca de ese dia en el local principal (o en el B), o null si no hay. */
export async function diaSinAbrirDe(fecha: string, otroLocal = false) {
  const secreto = clienteSecretoDePruebas();
  const local = otroLocal ? asegurarLocalB : idDelLocalPrincipal;
  const { data } = await secreto
    .from('dias_sin_abrir')
    .select('id, activo, marcado_por')
    .eq('local_id', await local(secreto))
    .eq('fecha', fecha)
    .maybeSingle();
  return data;
}

/** Borra las marcas de esos dias, de cualquier local, con su auditoria. */
export async function borrarDiasSinAbrir(fechas: string[]): Promise<void> {
  const secreto = clienteSecretoDePruebas();
  const { data } = await secreto.from('dias_sin_abrir').select('id').in('fecha', fechas);
  await secreto.from('dias_sin_abrir').delete().in('fecha', fechas);
  const ids = (data ?? []).map((dia) => dia.id);
  await secreto.from('auditoria').delete().in('registro_id', ids);
}

/** La tolerancia que tiene hoy el local principal: Santiago la cambia al mirar las pantallas. */
export async function toleranciaDelLocal(): Promise<number> {
  const secreto = clienteSecretoDePruebas();
  const { data, error } = await secreto
    .from('configuracion_de_caja')
    .select('tolerancia_centavos')
    .eq('local_id', await idDelLocalPrincipal(secreto))
    .single();
  if (error) throw new Error(`No pude leer la tolerancia: ${error.message}`);
  return data.tolerancia_centavos;
}

/** Vuelve la tolerancia del local principal a la que tenía antes de la prueba, no a una fija:
 * Santiago la cambia al mirar las pantallas. */
export async function restaurarTolerancia(valor: number): Promise<void> {
  const secreto = clienteSecretoDePruebas();
  await secreto
    .from('configuracion_de_caja')
    .update({ tolerancia_centavos: valor })
    .eq('local_id', await idDelLocalPrincipal(secreto));
}

/** Cambia las horas de cierre del local principal ('HH:MM'); restaurarlas al terminar. */
export async function horasDeCierre(mediodia: string, noche: string): Promise<void> {
  const secreto = clienteSecretoDePruebas();
  const { error } = await secreto
    .from('configuracion_de_caja')
    .update({ hora_cierre_mediodia: mediodia, hora_cierre_noche: noche })
    .eq('local_id', await idDelLocalPrincipal(secreto));
  if (error) throw new Error(`No pude cambiar las horas de cierre: ${error.message}`);
}

/** Las horas que deja la preparacion: tan tarde que las pruebas que venden hoy no se traban. */
export const HORAS_DE_PRUEBA = { mediodia: '23:58', noche: '23:59' } as const;

export function restaurarHorasDeCierre(): Promise<void> {
  return horasDeCierre(HORAS_DE_PRUEBA.mediodia, HORAS_DE_PRUEBA.noche);
}

/** Borra las postergaciones del local principal en esos dias, con su auditoria. */
export async function borrarPostergaciones(fechas: string[]): Promise<void> {
  const secreto = clienteSecretoDePruebas();
  const { data } = await secreto
    .from('postergaciones_de_cierre')
    .delete()
    .in('fecha', fechas)
    .eq('local_id', await idDelLocalPrincipal(secreto))
    .select('id');
  const ids = (data ?? []).map((fila) => fila.id);
  await secreto.from('auditoria').delete().in('registro_id', ids);
}
