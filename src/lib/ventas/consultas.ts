import { quienCobro } from './quienCobro';
import {
  edicionesDeLaVenta,
  type EdicionDeVenta,
  type FilaDeAuditoriaDeVenta,
} from './historialDeEdiciones';
import type { MedioDeVenta as Medio } from '../caja/resultado';
import { leerPanel } from '../menu/consultas';
import type { Cliente } from '../supabase/cliente';
import { POR_PAGINA, cantidadDePaginas } from '../usuarios/presentacion';
import { opcionesDeVenta, type OpcionDeVenta } from './opciones';
import type { FiltrosDeVentas, Origen } from './pantalla';
import type { RenglonParaEditar } from './ticketGuardado';

export type FilaDeVenta = {
  id: string;
  fecha: string;
  /** Cuando se cobro, o null si no se sabe: las viejas del Excel de Fudo solo traen el dia. */
  cerrada_en: string | null;
  /** El turno de la caja al que entró (1 Mediodía, 2 Noche), y su cierre si ya se cargó. */
  turno?: number;
  cierre_id?: string | null;
  origen: Origen;
  estado: string;
  anulado: boolean;
  total_centavos: number;
  canal: string | null;
  /** El nombre de quien la cargo; null si nadie (las viejas de Fudo entraban solas). */
  cargada_por: string | null;
  medios: Medio[];
  /** Si se editó después de cobrarla (pedido 102): la lista lo marca al lado del estado. */
  editada?: boolean;
  /** Lo descontado al cobrar (pedido 102): la lista lo muestra debajo del total. */
  descuento_centavos?: number;
  descuento_porcentaje?: number | null;
  descuento_tipo?: string | null;
};
export type Totales = {
  cobradoCentavos: number;
  cobradas: number;
  canceladoCentavos: number;
  canceladas: number;
  anuladoCentavos: number;
  anuladas: number;
};
export type ListaDeVentas = {
  filas: FilaDeVenta[];
  total: number;
  pagina: number;
  totales: Totales;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function comprobar<T>(
  respuesta: { data: T | null; error: { message: string } | null },
  que: string,
) {
  if (respuesta.error) throw new Error(`No pudimos leer ${que}: ${respuesta.error.message}`);
  return respuesta.data as T;
}

// Con un medio elegido, solo las ventas que tienen un pago con ese medio (inner join). Va aparte de
// los pagos que se muestran: con dos medios, la fila dice los dos (pedido 239).
function columnasDe(filtros: FiltrosDeVentas, contar: boolean): string {
  const conEse = filtros.medio ? ', con_medio:pagos_de_venta!inner(medio)' : '';
  if (contar) return `id${conEse}`;
  return `id, fecha, cerrada_en, turno, origen, estado, anulado, editada, descuento_centavos, descuento_porcentaje, descuento_tipo, total_centavos, creado_por, canal:canales_de_venta(nombre), autor:perfiles!ventas_creado_por_fkey(nombre), pagos:pagos_de_venta(medio)${conEse}`;
}

function consultaDe(cliente: Cliente, filtros: FiltrosDeVentas, contar = false) {
  let consulta = cliente
    .from('ventas')
    .select(columnasDe(filtros, contar), contar ? { count: 'exact', head: true } : undefined)
    .gte('fecha', filtros.desde)
    .lte('fecha', filtros.hasta);
  if (filtros.origen) consulta = consulta.eq('origen', filtros.origen);
  if (filtros.medio) consulta = consulta.eq('con_medio.medio', filtros.medio);
  if (filtros.tipo) consulta = consulta.eq('canal_id', filtros.tipo);
  if (filtros.persona) consulta = consulta.eq('creado_por', filtros.persona);
  if (filtros.estado === 'anulada') consulta = consulta.eq('anulado', true);
  else if (filtros.estado) consulta = consulta.eq('estado', filtros.estado).eq('anulado', false);
  return consulta;
}

async function totalesDe(cliente: Cliente, filtros: FiltrosDeVentas): Promise<Totales> {
  const respuesta = await cliente.rpc('ventas_totales', {
    desde: filtros.desde,
    hasta: filtros.hasta,
    ...(filtros.origen ? { el_origen: filtros.origen } : {}),
    ...(filtros.medio ? { el_medio: filtros.medio } : {}),
    ...(filtros.tipo ? { el_canal: filtros.tipo } : {}),
    ...(filtros.persona ? { el_creador: filtros.persona } : {}),
  });
  const [fila] = comprobar(respuesta, 'los totales');
  return {
    cobradoCentavos: fila?.cobrado_centavos ?? 0,
    cobradas: fila?.cobradas ?? 0,
    canceladoCentavos: fila?.cancelado_centavos ?? 0,
    canceladas: fila?.canceladas ?? 0,
    anuladoCentavos: fila?.anulado_centavos ?? 0,
    anuladas: fila?.anuladas ?? 0,
  };
}

type Leida = Omit<FilaDeVenta, 'canal' | 'cargada_por' | 'medios'> & {
  canal: { nombre: string } | null;
  autor: { nombre: string } | null;
  creado_por: string | null;
  pagos: { medio: Medio }[];
};

const aFila = ({ canal, autor, creado_por, pagos, ...venta }: Leida): FilaDeVenta => ({
  ...venta,
  canal: canal?.nombre ?? null,
  cargada_por: quienCobro(autor?.nombre, creado_por),
  medios: [...new Set(pagos.map((pago) => pago.medio))],
});

async function contar(cliente: Cliente, filtros: FiltrosDeVentas): Promise<number> {
  const { count, error } = await consultaDe(cliente, filtros, true);
  if (error) throw new Error(`No pudimos contar las ventas: ${error.message}`);
  return count ?? 0;
}

// A cada venta, el cierre de su turno si ya se cargó (el que no está anulado).
async function conSuCierre(cliente: Cliente, filas: FilaDeVenta[]): Promise<FilaDeVenta[]> {
  const dias = [...new Set(filas.map((f) => f.fecha))];
  if (dias.length === 0) return filas;
  const respuesta = await cliente
    .from('cierres_de_caja')
    .select('id, fecha, turno')
    .in('fecha', dias)
    .eq('anulado', false);
  const cierres = comprobar(respuesta, 'los cierres') as {
    id: string;
    fecha: string;
    turno: number;
  }[];
  const porTurno = new Map(cierres.map((c) => [`${c.fecha}|${c.turno}`, c.id]));
  return filas.map((f) => ({ ...f, cierre_id: porTurno.get(`${f.fecha}|${f.turno}`) ?? null }));
}

/** Una pagina de ventas, las ultimas primero, con los totales de todo lo filtrado. */
export async function listarVentas(
  cliente: Cliente,
  filtros: FiltrosDeVentas,
): Promise<ListaDeVentas> {
  const total = await contar(cliente, filtros);
  const pagina = Math.min(filtros.pagina, cantidadDePaginas(total));
  const desde = (pagina - 1) * POR_PAGINA;
  const respuesta = await consultaDe(cliente, filtros)
    .order('fecha', { ascending: false })
    .order('cerrada_en', { ascending: false, nullsFirst: false })
    .order('fecha_creacion', { ascending: false })
    .range(desde, desde + POR_PAGINA - 1);
  const leidas = (comprobar(respuesta, 'las ventas') as unknown as Leida[]).map(aFila);
  const filas = await conSuCierre(cliente, leidas);
  return { filas, total, pagina, totales: await totalesDe(cliente, filtros) };
}

/** Si el turno ya tiene su cierre: desde ahí la caja no anula sus ventas (pedido 231). */
export async function turnoConCierre(
  cliente: Cliente,
  fecha: string,
  turno: number | null | undefined,
): Promise<boolean> {
  if (!turno) return false;
  const respuesta = await cliente
    .from('cierres_de_caja')
    .select('id')
    .eq('fecha', fecha)
    .eq('turno', turno)
    .eq('anulado', false)
    .limit(1);
  return comprobar(respuesta, 'el cierre del turno').length > 0;
}

// Un turno no llega a tantas ventas; el tope es el de una lectura de la base.
const VENTAS_DE_UN_TURNO = 1000;

/** Las ventas de un turno de un día, en el orden en que se cobraron: el detalle del cierre. */
export async function ventasDelTurno(
  cliente: Cliente,
  fecha: string,
  turno: number,
): Promise<FilaDeVenta[]> {
  const respuesta = await cliente
    .from('ventas')
    .select(columnasDe({ medio: null } as FiltrosDeVentas, false))
    .eq('fecha', fecha)
    .eq('turno', turno)
    .order('cerrada_en', { ascending: true })
    .limit(VENTAS_DE_UN_TURNO);
  const leidas = comprobar(respuesta, 'las ventas del turno') as unknown as Leida[];
  return conSuCierre(cliente, leidas.map(aFila));
}

export type Venta = Omit<FilaDeVenta, 'medios'> & {
  /** Cuándo se cargó en el sistema. */
  fecha_creacion: string;
  comentario: string | null;
  motivo_anulacion: string | null;
  renglones: {
    id: string;
    producto_id: string | null;
    presentacion_id: string | null;
    descripcion: string;
    cantidad: number;
    precio_unitario_centavos: number;
    subtotal_centavos: number;
    precio_cambiado: boolean;
  }[];
  pagos: { medio: Medio; monto_centavos: number }[];
  /** Si suma a lo esperado de la caja de ese día (pedido 89). */
  en_la_caja: boolean;
  canal_id: string | null;
  /** El descuento del cobro (pedido 102): cuánto y por qué. */
  descuento_centavos: number;
  descuento_tipo: string | null;
  motivo_descuento: string | null;
  motivo_precio: string | null;
  /** La edición (pedido 102): el motivo, quién y cuándo. */
  motivo_edicion: string | null;
  editada_por: string | null;
  fecha_edicion: string | null;
};

const COLUMNAS_DE_VENTA =
  'id, fecha, fecha_creacion, turno, cerrada_en, origen, estado, anulado, editada, total_centavos, comentario, motivo_anulacion, ' +
  'en_la_caja, canal_id, motivo_edicion, editada_por, fecha_edicion, descuento_centavos, descuento_porcentaje, descuento_tipo, motivo_descuento, motivo_precio, ' +
  'creado_por, canal:canales_de_venta(nombre), autor:perfiles!ventas_creado_por_fkey(nombre), ' +
  'renglones:renglones_de_venta(id, producto_id, presentacion_id, descripcion, cantidad, precio_unitario_centavos, subtotal_centavos, precio_cambiado), ' +
  'pagos:pagos_de_venta(medio, monto_centavos)';

/** Una venta con sus renglones y sus pagos, o null si el id no sirve o no es del local. */
export async function ventaPorId(cliente: Cliente, id: string): Promise<Venta | null> {
  if (!UUID.test(id)) return null;
  const respuesta = await cliente
    .from('ventas')
    .select(COLUMNAS_DE_VENTA)
    .eq('id', id)
    .maybeSingle();
  const leida = comprobar(respuesta, 'la venta') as unknown as
    | (Omit<Venta, 'canal' | 'cargada_por'> & {
        canal: { nombre: string } | null;
        autor: { nombre: string } | null;
        creado_por: string | null;
      })
    | null;
  if (!leida) return null;
  const { autor, canal, creado_por, ...venta } = leida;
  const cargada_por = quienCobro(autor?.nombre, creado_por);
  return { ...venta, canal: canal?.nombre ?? null, cargada_por };
}

/** Los renglones de una venta para corregirla: lo cobrado y lo que hace falta para la cuenta. */
export async function renglonesParaEditar(
  cliente: Cliente,
  id: string,
): Promise<RenglonParaEditar[]> {
  if (!UUID.test(id)) return [];
  const respuesta = await cliente.rpc('ventas_para_editar', { la_venta: id });
  return comprobar(respuesta, 'los productos de la venta');
}

/** El historial de ediciones de la venta. Sale de una función: la caja no lee Auditoría. */
export async function ediciones(cliente: Cliente, id: string): Promise<EdicionDeVenta[]> {
  if (!UUID.test(id)) return [];
  const [respuesta, canales] = await Promise.all([
    cliente.rpc('ventas_ediciones', { la_venta: id }),
    canalesDeVenta(cliente),
  ]);
  const filas = comprobar(respuesta, 'las ediciones') as FilaDeAuditoriaDeVenta[];
  return edicionesDeLaVenta(filas, new Map(canales.map((c) => [c.id, c.nombre])));
}

/** Los productos del menu con cada presentacion y su precio, para cargar una venta a mano. */
export async function opcionesParaVender(cliente: Cliente): Promise<OpcionDeVenta[]> {
  return opcionesDeVenta(await leerPanel(cliente));
}

export type CanalDeVenta = {
  id: string;
  nombre: string;
  activo: boolean;
  deSistema: boolean;
  /** El cierre de caja pide lo facturado de este tipo. */
  seControla: boolean;
};

export async function canalesDeVenta(cliente: Cliente): Promise<CanalDeVenta[]> {
  const respuesta = await cliente
    .from('canales_de_venta')
    .select('id, nombre, activo, de_sistema, se_controla_en_el_cierre')
    // El orden lo arma el admin arrastrando (pedido 102).
    .order('orden')
    .order('nombre');
  return comprobar(respuesta, 'los tipos de venta').map((c) => ({
    id: c.id,
    nombre: c.nombre,
    activo: c.activo,
    deSistema: c.de_sistema,
    seControla: c.se_controla_en_el_cierre,
  }));
}
