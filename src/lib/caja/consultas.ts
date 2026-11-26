import type { Cliente } from '../supabase/cliente';
import { POR_PAGINA, cantidadDePaginas } from '../usuarios/presentacion';
import { diferenciasPorMedio, type DiferenciaDeMedio } from './diferencias';
import { fondosAnterioresDe } from './fondosAnteriores';
import { LIMITE_DE_MIS_CIERRES } from './misCierres';
import type { FiltrosDeControl } from './pantalla';
import type { EstadoDelCierre, Medio, ResultadoDeMedio } from './resultado';
import { resultadoDeFila, type FilaConVentas } from './resultadoDeFila';
import { controlesPorCierre, estadoConControles, type ResultadoDeControl } from './controles';
import { controlesDelRango } from './consultasDeTurnos';
import type { Turno } from './turnos';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIN_LIMITE = { desde: '2000-01-01', hasta: '2100-12-31' };

type Leida = FilaConVentas & {
  id: string;
  fecha: string;
  turno: number;
  anulado: boolean;
  persona_nombre: string;
  motivo_anulacion: string | null;
  comentario: string | null;
  queda_en_caja_centavos: number;
  /** Los tipos de venta controlados en este cierre (pedido 99). */
  controles: ResultadoDeControl[];
};

export type FilaDeCierre = {
  id: string;
  fecha: string;
  turno: Turno;
  /** Un cierre anulado conserva su cuenta, pero no cuenta para nada: se ve aparte. */
  estado: EstadoDelCierre;
  anulado: boolean;
  persona: string;
  /** Los medios que no dan exacto; vacio si da todo justo o si espera las ventas. */
  diferencias: DiferenciaDeMedio[];
  controles: ResultadoDeControl[];
  fondoInicialCentavos: number;
  /** Lo que quedó en la caja al cerrar: el fondo del turno siguiente. */
  quedaEnCajaCentavos: number;
  retirosCentavos: number;
};
export type ListaDeCierres = { filas: FilaDeCierre[]; total: number; pagina: number };

function comprobar<T>(
  respuesta: { data: T | null; error: { message: string } | null },
  que: string,
) {
  if (respuesta.error) throw new Error(`No pudimos leer ${que}: ${respuesta.error.message}`);
  return respuesta.data as T;
}

function aFila(leida: Leida): FilaDeCierre {
  const resultado = resultadoDeFila(leida);
  return {
    id: leida.id,
    fecha: leida.fecha,
    turno: leida.turno as Turno,
    estado: estadoConControles(resultado.estado, leida.controles),
    anulado: leida.anulado,
    persona: leida.persona_nombre,
    diferencias: diferenciasPorMedio(resultado.medios),
    controles: leida.controles,
    fondoInicialCentavos: leida.fondo_inicial_centavos,
    quedaEnCajaCentavos: leida.queda_en_caja_centavos,
    retirosCentavos: leida.retiros_centavos,
  };
}

// Cada cierre con sus controles por tipo, leidos a la vez.
async function leerCierres(cliente: Cliente, desde: string, hasta: string, persona?: string) {
  const [respuesta, controles] = await Promise.all([
    cliente.rpc('cierres_con_resultado', { desde, hasta, persona }),
    controlesDelRango(cliente, desde, hasta),
  ]);
  const leidas = comprobar(respuesta, 'los cierres') as unknown as Omit<Leida, 'controles'>[];
  const tolerancia = leidas[0]?.tolerancia_centavos ?? 0;
  const grupos = controlesPorCierre(controles, tolerancia);
  return leidas.map((l) => ({ ...l, controles: grupos.get(l.id) ?? [] })) as Leida[];
}

const coincide = (fila: FilaDeCierre, filtros: FiltrosDeControl) =>
  (filtros.anulados || !fila.anulado) && (!filtros.estado || fila.estado === filtros.estado);

/** Una pagina del control de cierres, los ultimos primero. La base deja ver todos solo al admin. */
export async function listarCierres(
  cliente: Cliente,
  filtros: FiltrosDeControl,
): Promise<ListaDeCierres> {
  const todos = await leerCierres(
    cliente,
    filtros.desde,
    filtros.hasta,
    filtros.personaId ?? undefined,
  );
  const visibles = todos.map(aFila).filter((fila) => coincide(fila, filtros));
  const pagina = Math.min(filtros.pagina, cantidadDePaginas(visibles.length));
  const desde = (pagina - 1) * POR_PAGINA;
  return { filas: visibles.slice(desde, desde + POR_PAGINA), total: visibles.length, pagina };
}

/** Los ultimos cierres que cargo una persona. */
export async function misCierres(cliente: Cliente, personaId: string): Promise<FilaDeCierre[]> {
  const todos = await leerCierres(cliente, SIN_LIMITE.desde, SIN_LIMITE.hasta, personaId);
  return todos
    .map(aFila)
    .filter((fila) => !fila.anulado)
    .slice(0, LIMITE_DE_MIS_CIERRES);
}

/** Los cierres de quien entra: el id sale de la sesion, sin esperar a que se lea el perfil. */
export async function misCierresDeLaSesion(cliente: Cliente): Promise<FilaDeCierre[]> {
  const { data } = await cliente.auth.getClaims();
  const id = data?.claims.sub;
  return id ? misCierres(cliente, id) : [];
}

export type Cierre = FilaDeCierre & {
  declarados: Record<Medio, number>;
  medios: ResultadoDeMedio[];
  quedaEnCajaCentavos: number;
  comentario: string | null;
  motivoDeAnulacion: string | null;
  retiros: { monto_centavos: number; quien: string; movimiento_id: string | null }[];
  /** Lo que entró a la caja en el turno (pedido 105). */
  ingresos: { monto_centavos: number; detalle: string; movimiento_id: string | null }[];
  gastos: {
    id: string;
    monto_centavos: number;
    descripcion: string | null;
    anulado: boolean;
    categoria_id: string;
  }[];
};

const COLUMNAS_DE_CIERRE =
  'id, fecha, turno, retiros:retiros_de_caja(monto_centavos, quien, movimiento_id), ' +
  'ingresos:ingresos_de_caja(monto_centavos, detalle, movimiento_id), ' +
  'gastos(id, monto_centavos, descripcion, anulado, categoria_id)';

type Salidas = Pick<Cierre, 'retiros' | 'ingresos' | 'gastos'> & { fecha: string; turno: Turno };

// La fila del cierre con sus retiros y sus gastos: de ahi sale la fecha para leer su cuenta.
async function salidasDelCierre(cliente: Cliente, id: string): Promise<Salidas | null> {
  if (!UUID.test(id)) return null;
  const base = await cliente
    .from('cierres_de_caja')
    .select(COLUMNAS_DE_CIERRE)
    .eq('id', id)
    .maybeSingle();
  return comprobar(base, 'el cierre') as unknown as Salidas | null;
}

function armarCierre(id: string, salidas: Salidas, delDia: Leida[]): Cierre | null {
  const leida = delDia.find((cierre) => cierre.id === id);
  if (!leida) return null;
  const { retiros, ingresos, gastos } = salidas;
  return { ...aFila(leida), ...detalleDe(leida), retiros, ingresos, gastos };
}

/** Un cierre con su cuenta, sus retiros y sus gastos, o null si no existe o no le corresponde verlo. */
export async function cierrePorId(cliente: Cliente, id: string): Promise<Cierre | null> {
  const salidas = await salidasDelCierre(cliente, id);
  if (!salidas) return null;
  return armarCierre(id, salidas, await leerCierres(cliente, salidas.fecha, salidas.fecha));
}

/**
 * El cierre y lo que quedo en el anterior, en dos tandas: con la fecha, su cuenta y el fondo salen
 * a la vez. Para un solo cierre, el fondo anterior es el fondo sugerido de su fecha.
 */
export async function cierreConFondoAnterior(
  cliente: Cliente,
  id: string,
): Promise<{ cierre: Cierre; fondoAnteriorCentavos: number | null } | null> {
  const salidas = await salidasDelCierre(cliente, id);
  if (!salidas) return null;
  const [delDia, fondoAnteriorCentavos] = await Promise.all([
    leerCierres(cliente, salidas.fecha, salidas.fecha),
    fondoSugerido(cliente, salidas.fecha, salidas.turno),
  ]);
  const cierre = armarCierre(id, salidas, delDia);
  return cierre ? { cierre, fondoAnteriorCentavos } : null;
}

function detalleDe(leida: Leida) {
  return {
    declarados: {
      efectivo: leida.efectivo_centavos,
      credito: leida.credito_centavos,
      debito: leida.debito_centavos,
      qr: leida.qr_centavos,
      transferencia: leida.transferencia_centavos,
    },
    medios: resultadoDeFila(leida).medios,
    quedaEnCajaCentavos: leida.queda_en_caja_centavos,
    comentario: leida.comentario,
    motivoDeAnulacion: leida.motivo_anulacion,
  };
}

/** Lo que quedo en la caja en el ultimo cierre anterior a ese turno, para precargar el fondo. */
export async function fondoSugerido(
  cliente: Cliente,
  fecha: string,
  turno: Turno = 2,
): Promise<number | null> {
  const respuesta = await cliente.rpc('cierres_fondo_sugerido', {
    la_fecha: fecha,
    el_turno: turno,
  });
  return comprobar(respuesta, 'el fondo de la caja');
}

/**
 * Lo que quedo en la caja en el cierre anterior a cada cierre del rango, sin esperar la lista: los
 * cierres de todas las personas (el anterior puede ser de otra) y el ultimo de antes del rango.
 */
export async function fondosDelRango(
  cliente: Cliente,
  desde: string,
  hasta: string,
): Promise<Map<string, number | null>> {
  const [cierres, antes] = await Promise.all([
    leerCierres(cliente, desde, hasta),
    fondoSugerido(cliente, desde, 1),
  ]);
  return fondosAnterioresDe(cierres, antes);
}

/** El dia del cierre del que sale el fondo sugerido; nulo si todavia no hay ninguno. */
export async function fechaDelFondoSugerido(
  cliente: Cliente,
  fecha: string,
  turno: Turno = 2,
): Promise<string | null> {
  const respuesta = await cliente.rpc('cierres_fecha_del_fondo', {
    la_fecha: fecha,
    el_turno: turno,
  });
  return comprobar(respuesta, 'el dia del fondo de la caja');
}

export async function toleranciaDeCaja(cliente: Cliente): Promise<number> {
  const respuesta = await cliente
    .from('configuracion_de_caja')
    .select('tolerancia_centavos')
    .single();
  return comprobar(respuesta, 'la tolerancia').tolerancia_centavos;
}

/** Desde qué monto la diferencia de un medio es grande y se avisa aparte en Inicio. */
export async function diferenciaGrandeDeCaja(cliente: Cliente): Promise<number> {
  const respuesta = await cliente
    .from('configuracion_de_caja')
    .select('diferencia_grande_centavos')
    .single();
  return comprobar(respuesta, 'la diferencia grande').diferencia_grande_centavos;
}

/** Los dias del rango que tienen un cierre sin anular. */
export async function diasConCierre(
  cliente: Cliente,
  desde: string,
  hasta: string,
): Promise<string[]> {
  const respuesta = await cliente
    .from('cierres_de_caja')
    .select('fecha')
    .eq('anulado', false)
    .gte('fecha', desde)
    .lte('fecha', hasta);
  return comprobar(respuesta, 'los dias con cierre').map((fila) => fila.fecha);
}

/** El dia del primer cierre del local: desde ahi se marcan los dias sin cierre. */
export async function primerDiaConCierre(cliente: Cliente): Promise<string | null> {
  const respuesta = await cliente
    .from('cierres_de_caja')
    .select('fecha')
    .eq('anulado', false)
    .order('fecha')
    .limit(1);
  return comprobar(respuesta, 'el primer cierre')[0]?.fecha ?? null;
}

/** Quienes pueden cargar cierres, para filtrar el control por persona. */
export async function personasDeCaja(cliente: Cliente): Promise<{ id: string; nombre: string }[]> {
  const respuesta = await cliente
    .from('perfiles')
    .select('id, nombre')
    .in('rol', ['caja', 'admin'])
    .order('nombre');
  return comprobar(respuesta, 'las personas');
}

/** Lo que quedo en la caja en el cierre anterior a cada uno; solo el admin lo puede leer. */
export async function fondosAnteriores(
  cliente: Cliente,
  ids: string[],
): Promise<Map<string, number | null>> {
  if (ids.length === 0) return new Map();
  const respuesta = await cliente.rpc('cierres_fondos_anteriores', { ids });
  const filas = comprobar(respuesta, 'los fondos anteriores');
  return new Map(filas.map((f) => [f.id, f.fondo_anterior_centavos]));
}
