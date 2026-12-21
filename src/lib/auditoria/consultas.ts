import type { Cliente } from '../supabase/cliente';
import { todas } from '../supabase/todas';

import { guardaCodigo } from './diccionario';
import { tablasDe, type FiltrosDeAuditoria } from './pantalla';
import { fechaYHora, type Fila, type Nombres, type RegistroDeAuditoria } from './textos';

export type ListaDeRegistros = { filas: RegistroDeAuditoria[]; total: number; pagina: number };

/** Las tarjetas son cortas: entran más por página que en otras listas. */
export const POR_PAGINA = 50;
export const cantidadDePaginas = (total: number) => Math.max(1, Math.ceil(total / POR_PAGINA));

const COLUMNAS = 'id, fecha, tabla, registro_id, accion, usuario_id, antes, despues, motivo';
// Argentina no cambia la hora en el ano: el dia empieza a las 00:00 -03:00.
const inicioDe = (dia: string) => `${dia}T00:00:00-03:00`;
const finDe = (dia: string) => `${dia}T23:59:59.999-03:00`;

function comprobar<T>(
  respuesta: { data: T | null; error: { message: string } | null },
  que: string,
) {
  if (respuesta.error) throw new Error(`No pudimos leer ${que}: ${respuesta.error.message}`);
  return respuesta.data as T;
}

function baseDe(cliente: Cliente, contar: boolean) {
  return cliente
    .from('auditoria')
    .select(contar ? 'id' : COLUMNAS, contar ? { count: 'exact', head: true } : undefined);
}

// Una venta es una sola tarjeta: el alta de sus renglones y pagos no se lista aparte, y la venta
// cuenta lo que llevó y cómo se pagó. Sus cambios y anulaciones sí se ven.
const HIJOS_DE_LA_VENTA = ['renglones_de_venta', 'pagos_de_venta'];
const HIJOS_DE_LA_COMPRA = ['renglones_de_compra'];
const HIJOS_DEL_CIERRE = ['controles_de_cierre', 'retiros_de_caja', 'ingresos_de_caja', 'gastos'];
const SIN_EL_ALTA_DE_LOS_HIJOS =
  'tabla.not.in.(renglones_de_venta,pagos_de_venta,controles_de_cierre,retiros_de_caja,ingresos_de_caja,renglones_de_compra),accion.neq.alta';
// Un gasto que salió de un cierre se cuenta en el cierre; el suelto sí tiene su tarjeta.
const SIN_EL_GASTO_DEL_CIERRE = 'tabla.neq.gastos,accion.neq.alta,despues->>cierre_id.is.null';

function consultaDe(cliente: Cliente, filtros: FiltrosDeAuditoria, contar = false) {
  let consulta = baseDe(cliente, contar)
    .gte('fecha', inicioDe(filtros.desde))
    .lte('fecha', finDe(filtros.hasta))
    .or(SIN_EL_ALTA_DE_LOS_HIJOS)
    .or(SIN_EL_GASTO_DEL_CIERRE);
  if (filtros.persona === 'sistema') consulta = consulta.is('usuario_id', null);
  else if (filtros.persona) consulta = consulta.eq('usuario_id', filtros.persona);
  if (filtros.modulo) consulta = consulta.in('tabla', tablasDe(filtros.modulo));
  if (filtros.accion) consulta = consulta.eq('accion', filtros.accion);
  return consulta;
}

async function contar(cliente: Cliente, filtros: FiltrosDeAuditoria): Promise<number> {
  const { count, error } = await consultaDe(cliente, filtros, true);
  if (error) throw new Error(`No pudimos contar la auditoria: ${error.message}`);
  return count ?? 0;
}

/** Una pagina de lo que paso, lo mas nuevo primero. RLS deja leer solo al admin de su local. */
export async function listarRegistros(
  cliente: Cliente,
  filtros: FiltrosDeAuditoria,
): Promise<ListaDeRegistros> {
  const total = await contar(cliente, filtros);
  const pagina = Math.min(filtros.pagina, cantidadDePaginas(total));
  const desde = (pagina - 1) * POR_PAGINA;
  const respuesta = await consultaDe(cliente, filtros)
    .order('fecha', { ascending: false })
    .order('id', { ascending: false })
    .range(desde, desde + POR_PAGINA - 1);
  const filas = comprobar(respuesta, 'la auditoria') as unknown as RegistroDeAuditoria[];
  return { filas: await conContexto(cliente, filas), total, pagina };
}

/** Un id que no es un numero no es un error: no hay registro, y la pantalla da 404. */
export async function registroPorId(
  cliente: Cliente,
  id: string,
): Promise<RegistroDeAuditoria | null> {
  // Hasta 15 cifras: entra entero en un number de JavaScript.
  if (!/^\d{1,15}$/.test(id)) return null;
  const respuesta = await cliente
    .from('auditoria')
    .select(COLUMNAS)
    .eq('id', Number(id))
    .maybeSingle();
  const registro = comprobar(respuesta, 'el registro') as unknown as RegistroDeAuditoria | null;
  return registro ? ((await conContexto(cliente, [registro]))[0] ?? null) : null;
}

// A que pertenecen hoy los precios y las presentaciones, y de cuándo y cuánto es una venta o una
// compra: un cambio o una anulación no lo guardan.
const PADRES = {
  ventas: 'id, fecha, total_centavos',
  compras: 'id, fecha, proveedor_id, total_centavos',
  precios: 'id, producto_id, presentacion_id',
  presentaciones: 'id, categoria_id',
} as const;
type ConPadre = keyof typeof PADRES;

async function padresDe(cliente: Cliente, tabla: ConPadre, ids: string[]) {
  if (ids.length === 0) return new Map<string, Fila>();
  const { data } = await cliente.from(tabla).select(PADRES[tabla]).in('id', ids);
  const filas = (data ?? []) as unknown as (Fila & { id: string })[];
  return new Map(filas.map((fila) => [fila.id, fila]));
}

type Hijo = Fila & { tabla: string };

// Lo cargado junto con el padre se graba en la misma operación; una edición posterior vuelve a
// grabar sus partes (retiros, tipos) y no es parte de lo que se cargó entonces.
const MISMA_OPERACION_MS = 5000;

type Padres = Map<string, number>;

type Alta = { tabla: string; despues: unknown; fecha: string };

// Todas, de a tandas: un cierre con sus retiros y sus tipos pasa enseguida de mil (pedido 238).
const altasDe = (cliente: Cliente, columna: string, tablas: string[], padres: Padres) =>
  todas<Alta>((desde, hasta) =>
    cliente
      .from('auditoria')
      .select('tabla, despues, fecha')
      .eq('accion', 'alta')
      .in('tabla', tablas)
      .in(`despues->>${columna}`, [...padres.keys()])
      .order('id')
      .range(desde, hasta),
  );

/** Lo que se cargó junto con cada venta o cierre de la página, leído de sus propios registros. */
async function hijosDe(cliente: Cliente, columna: string, tablas: string[], padres: Padres) {
  const porPadre = new Map<string, Hijo[]>();
  if (padres.size === 0) return porPadre;
  for (const { tabla, despues, fecha } of await altasDe(cliente, columna, tablas, padres)) {
    const fila = (despues ?? {}) as Fila;
    const padre = String(fila[columna]);
    if (Math.abs(Date.parse(fecha) - (padres.get(padre) ?? 0)) > MISMA_OPERACION_MS) continue;
    porPadre.set(padre, [...(porPadre.get(padre) ?? []), { ...fila, tabla }]);
  }
  return porPadre;
}

const padresDeAlta = (registros: RegistroDeAuditoria[], tabla: string): Padres =>
  new Map(
    registros
      .filter((r) => r.tabla === tabla && r.accion === 'alta')
      .map((r) => [r.registro_id, Date.parse(r.fecha)]),
  );

async function deLosPadres(cliente: Cliente, registros: RegistroDeAuditoria[]) {
  const [compras, ventas, cierres] = await Promise.all([
    hijosDe(cliente, 'compra_id', HIJOS_DE_LA_COMPRA, padresDeAlta(registros, 'compras')),
    hijosDe(cliente, 'venta_id', HIJOS_DE_LA_VENTA, padresDeAlta(registros, 'ventas')),
    hijosDe(cliente, 'cierre_id', HIJOS_DEL_CIERRE, padresDeAlta(registros, 'cierres_de_caja')),
  ]);
  return new Map<string, Fila>(
    [...compras, ...ventas, ...cierres].map(([id, hijos]) => [id, { hijos }]),
  );
}

const TABLAS_CON_PADRE = Object.keys(PADRES) as ConPadre[];

/** Suma a cada registro lo que le falta para contarse solo: a qué pertenece o qué se cargó junto. */
async function conContexto(
  cliente: Cliente,
  registros: RegistroDeAuditoria[],
): Promise<RegistroDeAuditoria[]> {
  const idsDe = (tabla: ConPadre) => [
    ...new Set(registros.filter((r) => r.tabla === tabla).map((r) => r.registro_id)),
  ];
  const [hijos, ...leidos] = await Promise.all([
    deLosPadres(cliente, registros),
    ...TABLAS_CON_PADRE.map((tabla) => padresDe(cliente, tabla, idsDe(tabla))),
  ]);
  const padres = new Map<string, Map<string, Fila>>(
    TABLAS_CON_PADRE.map((t, i) => [t, leidos[i]!]),
  );
  const contextoDe = (r: RegistroDeAuditoria): Fila | null =>
    (r.accion === 'alta' ? hijos.get(r.registro_id) : undefined) ??
    padres.get(r.tabla)?.get(r.registro_id) ??
    null;
  return registros.map((r) => ({ ...r, contexto: contextoDe(r) }));
}

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Los codigos que hay que mostrar con su nombre: la persona y cada columna que guarda un id.
function codigosDe(registros: RegistroDeAuditoria[]): string[] {
  const codigos = new Set<string>();
  for (const registro of registros) {
    if (registro.usuario_id) codigos.add(registro.usuario_id);
    // El propio dato tambien: el registro dice cual fue.
    if (ES_UUID.test(registro.registro_id)) codigos.add(registro.registro_id);
    const hijos = ((registro.contexto?.hijos ?? []) as Fila[]).filter(Boolean);
    for (const fila of [registro.antes, registro.despues, registro.contexto, ...hijos]) {
      for (const [columna, valor] of Object.entries(fila ?? {})) {
        if (guardaCodigo(columna) && typeof valor === 'string' && ES_UUID.test(valor))
          codigos.add(valor);
      }
    }
  }
  return [...codigos];
}

type Busqueda = (cliente: Cliente, ids: string[]) => PromiseLike<{ id: string; texto: string }[]>;

const conNombre =
  (
    tabla:
      | 'perfiles'
      | 'proveedores'
      | 'insumos'
      | 'categorias_de_gasto'
      | 'categorias'
      | 'productos'
      | 'presentaciones'
      | 'canales_de_venta',
  ): Busqueda =>
  async (cliente, ids) => {
    const { data } = await cliente.from(tabla).select('id, nombre').in('id', ids);
    return (data ?? []).map((fila) => ({ id: fila.id, texto: fila.nombre }));
  };

const BUSQUEDAS: Busqueda[] = [
  conNombre('perfiles'),
  conNombre('proveedores'),
  conNombre('insumos'),
  conNombre('categorias_de_gasto'),
  conNombre('categorias'),
  conNombre('productos'),
  conNombre('presentaciones'),
  conNombre('canales_de_venta'),
  async (cliente, ids) => {
    const { data } = await cliente.from('cierres_de_caja').select('id, fecha').in('id', ids);
    return (data ?? []).map((fila) => ({
      id: fila.id,
      texto: `Cierre del ${fila.fecha.split('-').reverse().join('/')}`,
    }));
  },
  async (cliente, ids) => {
    const { data } = await cliente.from('compras').select('id, fecha').in('id', ids);
    return (data ?? []).map(({ id, fecha }) => ({
      id,
      texto: fecha ? `Compra del ${fecha.split('-').reverse().join('/')}` : 'Compra pedida',
    }));
  },
  async (cliente, ids) => {
    const { data } = await cliente
      .from('formas_de_compra')
      .select('id, como_se_compra, insumos(nombre)')
      .in('id', ids);
    return (data ?? []).map(({ id, como_se_compra: como, insumos }) => ({
      id,
      texto: insumos ? `${insumos.nombre} · ${como}` : como,
    }));
  },
  async (cliente, ids) => {
    const { data } = await cliente
      .from('gastos_recurrentes')
      .select('id, descripcion')
      .in('id', ids);
    return (data ?? []).map((fila) => ({
      id: fila.id,
      texto: fila.descripcion ?? 'Gasto fijo',
    }));
  },
];

/** El nombre de cada persona, categoria, proveedor, producto o cierre que nombran los registros. */
export async function nombresDe(
  cliente: Cliente,
  registros: RegistroDeAuditoria[],
): Promise<Nombres> {
  const ids = codigosDe(registros);
  if (ids.length === 0) return new Map();
  const encontrados = await Promise.all(BUSQUEDAS.map((buscar) => buscar(cliente, ids)));
  return new Map(encontrados.flat().map(({ id, texto }) => [id, texto]));
}

/** Las personas del local, tambien las desactivadas: sus registros siguen a su nombre. */
export async function personasDeAuditoria(
  cliente: Cliente,
): Promise<{ id: string; nombre: string }[]> {
  const respuesta = await cliente.from('perfiles').select('id, nombre').order('nombre');
  return comprobar(respuesta, 'las personas');
}

/** Quien cargo un dato y cuando, leido de su registro de alta. */
export async function altaDe(
  cliente: Cliente,
  tabla: string,
  id: string,
): Promise<{ persona: string; fecha: string } | null> {
  const respuesta = await cliente
    .from('auditoria')
    .select('fecha, persona:perfiles!auditoria_usuario_id_fkey(nombre)')
    .eq('tabla', tabla)
    .eq('registro_id', id)
    .eq('accion', 'alta')
    .limit(1)
    .maybeSingle();
  const alta = comprobar(respuesta, 'el alta') as unknown as {
    fecha: string;
    persona: { nombre: string } | null;
  } | null;
  if (!alta) return null;
  return { persona: alta.persona?.nombre ?? 'El sistema', fecha: fechaYHora(alta.fecha) };
}
