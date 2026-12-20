import type { Cliente } from '../supabase/cliente';
import { todas } from '../supabase/todas';
import { POR_PAGINA, cantidadDePaginas } from '../usuarios/presentacion';
import { FILTRO_DE_CAJA } from './deCaja';
import type { MedioDePago } from './esquemas';
import { filtroDeBusqueda, proveedoresBuscados, TODOS_LOS_MESES } from './busqueda';
import { conLaMercaderia } from './mercaderia';
import type { TipoDeGasto } from './pantalla';
import type { Frecuencia } from './vencimientos';

export type FilaDeGasto = {
  id: string;
  fecha: string;
  monto_centavos: number;
  descripcion: string | null;
  medio_de_pago: MedioDePago;
  anulado: boolean;
  recurrente_id: string | null;
  cierre_id: string | null;
  turno?: number | null;
  anotado_en_el_turno?: boolean;
  /** El número de factura (pedido 219). */
  comprobante: string | null;
  /** El saldo a favor del proveedor que se usó al pagarlo (pedidos 220 y 223). */
  credito_usado_centavos: number;
  categoria: string;
  proveedor: string | null;
  /** La frecuencia del fijo que lo cargó, o null si no lo cargó un fijo. */
  frecuencia: Frecuencia | null;
  /** De la categoría marcada como mercadería, por su marca y no por el nombre (pedido 180). */
  mercaderia: boolean;
  /** Trae lo que vino, él o lo por pagar que pagó (pedido 118). */
  conDetalle: boolean;
};
/** Qué gastos leer: Pagados manda el mes; la ficha de un proveedor, el año y el proveedor. */
export type ConsultaDeGastos = {
  desde: string;
  hasta: string;
  tipo?: TipoDeGasto | null;
  categoriaId?: string | null;
  proveedorId?: string | null;
  pagina: number;
  busqueda?: string | null;
  /** Los proveedores cuyo nombre coincide con lo buscado. */
  proveedoresBuscados?: string[];
};
export type ListaDeGastos = {
  filas: FilaDeGasto[];
  total: number;
  pagina: number;
  totalCentavos: number;
};
export type Opcion = { id: string; nombre: string; activo: boolean };
export type OpcionDeCategoria = Opcion & { pide_proveedor: boolean; es_mercaderia: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLUMNAS_DE_FILA =
  'id, fecha, monto_centavos, descripcion, medio_de_pago, anulado, recurrente_id, cierre_id, ' +
  'turno, anotado_en_el_turno, compra_id, comprobante, credito_usado_centavos, ' +
  'categoria:categorias_de_gasto(nombre, es_mercaderia), proveedor:proveedores(nombre), ' +
  'recurrente:gastos_recurrentes(frecuencia), pago:gastos_por_pagar(compra_id)';

type Armados = 'categoria' | 'proveedor' | 'frecuencia' | 'conDetalle' | 'mercaderia';

type FilaLeida = Omit<FilaDeGasto, Armados> & {
  categoria: { nombre: string; es_mercaderia?: boolean } | null;
  proveedor: { nombre: string } | null;
  recurrente: { frecuencia: Frecuencia } | null;
  compra_id: string | null;
  pago: { compra_id: string | null } | null;
};

function aFilaDeGasto({ recurrente, compra_id, pago, ...fila }: FilaLeida): FilaDeGasto {
  const conDetalle = Boolean(compra_id ?? pago?.compra_id);
  const mercaderia = Boolean(fila.categoria?.es_mercaderia);
  const frecuencia = recurrente?.frecuencia ?? null;
  return { ...aplanar(fila), frecuencia, conDetalle, mercaderia };
}

type ConNombres = Pick<FilaLeida, 'categoria' | 'proveedor'>;

// PostgREST trae la categoria y el proveedor como objetos: la pantalla usa solo el nombre.
function aplanar<T extends ConNombres>(fila: T) {
  return {
    ...fila,
    categoria: fila.categoria?.nombre ?? '',
    proveedor: fila.proveedor?.nombre ?? null,
  };
}

function comprobar<T>(
  respuesta: { data: T | null; error: { message: string } | null },
  que: string,
) {
  if (respuesta.error) throw new Error(`No pudimos leer ${que}: ${respuesta.error.message}`);
  return respuesta.data as T;
}

function consultaDeGastos(
  cliente: Cliente,
  filtros: ConsultaDeGastos,
  columnas: string,
  contar = false,
) {
  let consulta = cliente
    .from('gastos')
    .select(columnas, contar ? { count: 'exact', head: true } : undefined)
    .gte('fecha', filtros.desde)
    .lte('fecha', filtros.hasta);
  if (filtros.categoriaId) consulta = consulta.eq('categoria_id', filtros.categoriaId);
  if (filtros.proveedorId) consulta = consulta.eq('proveedor_id', filtros.proveedorId);
  if (filtros.tipo === 'fijos') consulta = consulta.not('recurrente_id', 'is', null);
  if (filtros.tipo === 'caja') consulta = consulta.or(FILTRO_DE_CAJA);
  if (filtros.busqueda) {
    consulta = consulta.or(filtroDeBusqueda(filtros.busqueda, filtros.proveedoresBuscados ?? []));
  }
  return consulta;
}

async function totalDe(cliente: Cliente, filtros: ConsultaDeGastos): Promise<number> {
  const respuesta = await cliente.rpc('gastos_total', {
    desde: filtros.desde,
    hasta: filtros.hasta,
    ...(filtros.categoriaId ? { la_categoria: filtros.categoriaId } : {}),
    ...(filtros.proveedorId ? { el_proveedor: filtros.proveedorId } : {}),
    ...(filtros.tipo ? { el_tipo: filtros.tipo } : {}),
  });
  return comprobar(respuesta, 'el total');
}

async function contarGastos(cliente: Cliente, filtros: ConsultaDeGastos): Promise<number> {
  const { count, error } = await consultaDeGastos(cliente, filtros, 'id', true);
  if (error) throw new Error(`No pudimos contar los gastos: ${error.message}`);
  return count ?? 0;
}

/** Una pagina de gastos del local, los ultimos primero, con el total sin anulados. */
export async function listarGastos(
  cliente: Cliente,
  pedidos: ConsultaDeGastos,
): Promise<ListaDeGastos> {
  return paginaDeGastos(
    cliente,
    await conLaMercaderia(cliente, await conLaBusqueda(cliente, pedidos)),
  );
}

/** Con una búsqueda, la lista mira todos los meses y suma los proveedores que coinciden. */
async function conLaBusqueda(
  cliente: Cliente,
  pedidos: ConsultaDeGastos,
): Promise<ConsultaDeGastos> {
  if (!pedidos.busqueda) return pedidos;
  const proveedores = await proveedoresBuscados(cliente, pedidos.busqueda);
  return { ...pedidos, ...TODOS_LOS_MESES, proveedoresBuscados: proveedores };
}

// El total de la base no sabe buscar: con una búsqueda, se suma lo encontrado sin lo anulado.
async function totalBuscado(cliente: Cliente, filtros: ConsultaDeGastos): Promise<number> {
  const filas = await todas<{ monto_centavos: number }>((desde, hasta) =>
    consultaDeGastos(cliente, filtros, 'monto_centavos')
      .eq('anulado', false)
      .order('id')
      .range(desde, hasta),
  );
  return filas.reduce((total, fila) => total + Number(fila.monto_centavos), 0);
}

async function paginaDeGastos(cliente: Cliente, filtros: ConsultaDeGastos): Promise<ListaDeGastos> {
  const total = await contarGastos(cliente, filtros);
  const pagina = Math.min(filtros.pagina, cantidadDePaginas(total));
  const desde = (pagina - 1) * POR_PAGINA;
  const respuesta = await consultaDeGastos(cliente, filtros, COLUMNAS_DE_FILA)
    .order('fecha', { ascending: false })
    .order('fecha_creacion', { ascending: false })
    .order('id')
    .range(desde, desde + POR_PAGINA - 1);
  const filas = comprobar(respuesta, 'los gastos') as unknown as FilaLeida[];
  return {
    filas: filas.map(aFilaDeGasto),
    total,
    pagina,
    totalCentavos: filtros.busqueda
      ? await totalBuscado(cliente, filtros)
      : await totalDe(cliente, filtros),
  };
}

export type Gasto = {
  id: string;
  fecha: string;
  categoria_id: string;
  monto_centavos: number;
  descripcion: string | null;
  proveedor_id: string | null;
  medio_de_pago: MedioDePago;
  comprobante: string | null;
  anulado: boolean;
  motivo_anulacion: string | null;
  recurrente_id: string | null;
  cierre_id: string | null;
  /** Lo por pagar que pagó: anulado el gasto, vuelve a Próximos pagos. */
  por_pagar_id: string | null;
  /** La compra que lo generó, directo o por lo por pagar que pagó (pedido 96). */
  compra_id: string | null;
  /** El saldo a favor del proveedor que se usó al pagarlo (pedido 225). */
  credito_usado_centavos: number;
  /** Va en negativo: no se corrige como un gasto, se anula (pedido 238). */
  es_nota_de_credito: boolean;
  turno?: number | null;
  anotado_en_el_turno?: boolean;
};

type GastoLeido = Omit<Gasto, 'compra_id'> & {
  compra_id: string | null;
  pago: { compra_id: string | null } | null;
};

/** Un id mal escrito en la URL no es un error: no hay gasto, y la pantalla da 404. */
export async function gastoPorId(cliente: Cliente, id: string): Promise<Gasto | null> {
  if (!UUID.test(id)) return null;
  const respuesta = await cliente
    .from('gastos')
    .select(
      'id, fecha, categoria_id, monto_centavos, descripcion, proveedor_id, medio_de_pago, ' +
        'comprobante, anulado, motivo_anulacion, recurrente_id, cierre_id, por_pagar_id, ' +
        'compra_id, credito_usado_centavos, es_nota_de_credito, turno, anotado_en_el_turno, ' +
        'pago:gastos_por_pagar(compra_id)',
    )
    .eq('id', id)
    .maybeSingle();
  const leido = comprobar(respuesta, 'el gasto') as unknown as GastoLeido | null;
  if (!leido) return null;
  const { pago, ...gasto } = leido;
  return { ...gasto, compra_id: gasto.compra_id ?? pago?.compra_id ?? null };
}

/** Categorias (sin las del sistema) y proveedores, activos o no: el formulario elige. */
export async function opcionesDeGasto(
  cliente: Cliente,
): Promise<{ categorias: OpcionDeCategoria[]; proveedores: Opcion[] }> {
  const [categorias, proveedores] = await Promise.all([
    cliente
      .from('categorias_de_gasto')
      .select('id, nombre, activo, pide_proveedor, es_mercaderia')
      .eq('de_sistema', false)
      .order('nombre'),
    cliente.from('proveedores').select('id, nombre, activo').order('nombre').limit(1000),
  ]);
  return {
    categorias: comprobar(categorias, 'las categorias'),
    proveedores: comprobar(proveedores, 'los proveedores'),
  };
}

export type FilaDeRecurrente = {
  id: string;
  descripcion: string | null;
  monto_centavos: number;
  medio_de_pago: MedioDePago;
  frecuencia: Frecuencia;
  primer_vencimiento: string;
  generar_desde: string | null;
  activo: boolean;
  categoria: string;
  proveedor: string | null;
};

export async function listarRecurrentes(cliente: Cliente): Promise<FilaDeRecurrente[]> {
  const respuesta = await cliente
    .from('gastos_recurrentes')
    .select(
      'id, descripcion, monto_centavos, medio_de_pago, frecuencia, primer_vencimiento, ' +
        'generar_desde, activo, ' +
        'categoria:categorias_de_gasto(nombre), proveedor:proveedores(nombre)',
    )
    .order('activo', { ascending: false })
    .order('primer_vencimiento')
    .order('id');
  const filas = comprobar(respuesta, 'los recurrentes') as unknown as (Omit<
    FilaDeRecurrente,
    'categoria' | 'proveedor'
  > &
    ConNombres)[];
  return filas.map(aplanar);
}

export type Recurrente = {
  id: string;
  categoria_id: string;
  monto_centavos: number;
  descripcion: string | null;
  proveedor_id: string | null;
  medio_de_pago: MedioDePago;
  frecuencia: Frecuencia;
  primer_vencimiento: string;
  generar_desde: string | null;
  activo: boolean;
};

export async function recurrentePorId(cliente: Cliente, id: string): Promise<Recurrente | null> {
  if (!UUID.test(id)) return null;
  const respuesta = await cliente
    .from('gastos_recurrentes')
    .select(
      'id, categoria_id, monto_centavos, descripcion, proveedor_id, medio_de_pago, frecuencia, ' +
        'primer_vencimiento, generar_desde, activo',
    )
    .eq('id', id)
    .maybeSingle();
  return comprobar(respuesta, 'el recurrente') as unknown as Recurrente | null;
}

export type PagoDelRecurrente = {
  id: string;
  fecha: string;
  monto_centavos: number;
  anulado: boolean;
};

/** Los últimos seis gastos que cargó un fijo, el más nuevo primero. */
export async function pagosDelRecurrente(
  cliente: Cliente,
  id: string,
): Promise<PagoDelRecurrente[]> {
  const respuesta = await cliente
    .from('gastos')
    .select('id, fecha, monto_centavos, anulado')
    .eq('recurrente_id', id)
    .order('fecha', { ascending: false })
    .limit(6);
  return comprobar(respuesta, 'los pagos del fijo');
}

// Las categorias y lo que espera categoria viven en categorias.ts.
export {
  listarCategorias,
  paraClasificar,
  sinClasificar,
  type FilaDeCategoria,
  type FilaParaClasificar,
} from './categorias';
