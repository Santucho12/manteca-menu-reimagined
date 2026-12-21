import { rangoDelMes } from '../gastos/meses';
import type { Cliente } from '../supabase/cliente';
import { sePuedeDetallar } from './detallable';
import type { NombreDeLaDiferencia } from './diferencia';
import { loQueFaltaDe, type Falta } from './loQueFalta';
import type { ResumenDeCompra } from './resumen';

export {
  formasParaComprar,
  ultimosPrecios,
  type FormaParaComprar,
  type UltimoPagado,
} from './formas';

export type FilaDeCompra = {
  id: string;
  estado: 'pedida' | 'recibida';
  anulado: boolean;
  fecha: string | null;
  total_centavos: number;
  proveedor: string;
  renglones: number;
  pagada: boolean;
  vencimiento: string | null;
};
/** Una compra de la lista, con lo que falta pagar si se pagó en parte (pedido 237). */
export type CompraDeLaLista = FilaDeCompra & {
  faltan: Falta[];
  /** Lo que se debe hoy: con una nota de crédito, la factura y no lo que vino (pedido 241). */
  debeCentavos: number;
};
export type RenglonDeLaCompra = {
  formaId: string;
  insumo: string;
  comoSeCompra: string;
  cantidadPedida: number | null;
  cantidad: number;
  precioCentavos: number;
  subtotalCentavos: number;
};
export type Compra = FilaDeCompra & {
  proveedorId: string;
  telefono: string | null;
  factura: string | null;
  otrosCargosCentavos: number;
  /** Cómo se nombró lo pagado de más, si quedó (pedido 190). */
  diferencia: NombreDeLaDiferencia | null;
  gastoId: string | null;
  /** Lo por pagar de la compra y su pago, si ya se pagó (pedido 199). */
  porPagarId: string | null;
  pagoId: string | null;
  motivoAnulacion: string | null;
  renglonesDeLaCompra: RenglonDeLaCompra[];
};

type CompraDeLaBase = {
  id: string;
  estado: 'pedida' | 'recibida';
  anulado: boolean;
  fecha: string | null;
  total_centavos: number;
  gasto_id: string | null;
  proveedores: { nombre: string } | null;
  renglones_de_compra: { count: number }[];
  gastos_por_pagar: {
    vencimiento: string;
    monto_centavos: number;
    pagos: { id: string; anulado: boolean }[];
  } | null;
};
export type DetalleDeLaBase = {
  forma_de_compra_id: string;
  cantidad_pedida: number | null;
  cantidad: number;
  precio_unitario_centavos: number;
  subtotal_centavos: number;
  formas_de_compra: { como_se_compra: string; insumos: { nombre: string } | null } | null;
};
type CompraEnteraDeLaBase = CompraDeLaBase & {
  proveedor_id: string;
  por_pagar_id: string | null;
  factura: string | null;
  otros_cargos_centavos: number;
  diferencia: NombreDeLaDiferencia | null;
  motivo_anulacion: string | null;
  proveedor: { telefono: string | null } | null;
  detalle: DetalleDeLaBase[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLUMNAS_DE_LISTA =
  'id, estado, anulado, fecha, total_centavos, gasto_id, proveedores(nombre), renglones_de_compra(count), gastos_por_pagar!compras_por_pagar_id_fkey(vencimiento, monto_centavos, pagos:gastos(id, anulado))';
const COLUMNAS_DE_LA_COMPRA = `${COLUMNAS_DE_LISTA}, proveedor_id, por_pagar_id, factura, otros_cargos_centavos, diferencia, motivo_anulacion, proveedor:proveedores(telefono), detalle:renglones_de_compra(forma_de_compra_id, cantidad_pedida, cantidad, precio_unitario_centavos, subtotal_centavos, formas_de_compra(como_se_compra, insumos(nombre)))`;

function filaDe(c: CompraDeLaBase): FilaDeCompra {
  return {
    id: c.id,
    estado: c.estado,
    anulado: c.anulado,
    fecha: c.fecha,
    total_centavos: c.total_centavos,
    proveedor: c.proveedores?.nombre ?? '',
    renglones: c.renglones_de_compra[0]?.count ?? 0,
    pagada: c.gasto_id !== null || (c.gastos_por_pagar?.pagos ?? []).some((p) => !p.anulado),
    vencimiento: c.gastos_por_pagar?.vencimiento ?? null,
  };
}

// Los pagos de una compra: su gasto, si se pagó al cargarla, o el pago de lo por pagar.
const pagosDeLaCompra = (c: CompraDeLaBase): string[] => {
  if (c.anulado) return [];
  if (c.gasto_id) return [c.gasto_id];
  return (c.gastos_por_pagar?.pagos ?? []).filter((p) => !p.anulado).map((p) => p.id);
};

export const renglonDe = (r: DetalleDeLaBase): RenglonDeLaCompra => ({
  formaId: r.forma_de_compra_id,
  insumo: r.formas_de_compra?.insumos?.nombre ?? '',
  comoSeCompra: r.formas_de_compra?.como_se_compra ?? '',
  cantidadPedida: r.cantidad_pedida,
  cantidad: r.cantidad,
  precioCentavos: r.precio_unitario_centavos,
  subtotalCentavos: r.subtotal_centavos,
});

function compraDe(c: CompraEnteraDeLaBase): Compra {
  return {
    ...filaDe(c),
    proveedorId: c.proveedor_id,
    telefono: c.proveedor?.telefono ?? null,
    factura: c.factura,
    otrosCargosCentavos: c.otros_cargos_centavos,
    diferencia: c.diferencia,
    gastoId: c.gasto_id,
    porPagarId: c.por_pagar_id,
    pagoId: c.gastos_por_pagar?.pagos.find((p) => !p.anulado)?.id ?? null,
    motivoAnulacion: c.motivo_anulacion,
    renglonesDeLaCompra: c.detalle.map(renglonDe),
  };
}

/** Una compra con sus renglones. Un id mal escrito no es un error: no hay compra. */
export async function compraPorId(cliente: Cliente, id: string): Promise<Compra | null> {
  if (!UUID.test(id)) return null;
  const { data, error } = await cliente
    .from('compras')
    .select(COLUMNAS_DE_LA_COMPRA)
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(`No pudimos leer la compra: ${error.message}`);
  return data ? compraDe(data as unknown as CompraEnteraDeLaBase) : null;
}

export type GastoParaCompra = {
  id: string;
  fecha: string;
  montoCentavos: number;
  descripcion: string | null;
  /** Lo pagó la caja: lo pagado no se corrige desde Gastos (pedido 190). */
  deCaja: boolean;
};

type GastoDeLaBase = {
  id: string;
  fecha: string;
  monto_centavos: number;
  descripcion: string | null;
  compra_id: string | null;
  anulado: boolean;
  cierre_id: string | null;
  anotado_en_el_turno: boolean;
  categorias_de_gasto: { de_sistema: boolean; es_mercaderia: boolean } | null;
  pago: { compra_id: string | null; diferencia_de: string | null } | null;
};

const COLUMNAS_DEL_GASTO =
  'id, fecha, monto_centavos, descripcion, compra_id, anulado, cierre_id, anotado_en_el_turno, ' +
  'categorias_de_gasto(de_sistema, es_mercaderia), pago:gastos_por_pagar(compra_id, diferencia_de)';

const sePuedeDetallarElGasto = (g: GastoDeLaBase) =>
  sePuedeDetallar({
    anulado: g.anulado,
    compraId: g.compra_id,
    esMercaderia: Boolean(g.categorias_de_gasto?.es_mercaderia),
    sinClasificar: Boolean(g.categorias_de_gasto?.de_sistema),
    pagoConDetalle: Boolean(g.pago?.compra_id ?? g.pago?.diferencia_de),
  });

const aGastoParaCompra = (gasto: GastoDeLaBase): GastoParaCompra => ({
  id: gasto.id,
  fecha: gasto.fecha,
  montoCentavos: gasto.monto_centavos,
  descripcion: gasto.descripcion,
  deCaja: Boolean(gasto.cierre_id) || gasto.anotado_en_el_turno,
});

/** El gasto al que se le suma lo que vino (pedido 118); si ya no se puede, nada. */
export async function gastoParaCompra(
  cliente: Cliente,
  id: string,
): Promise<GastoParaCompra | null> {
  if (!UUID.test(id)) return null;
  const { data, error } = await cliente
    .from('gastos')
    .select(COLUMNAS_DEL_GASTO)
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(`No pudimos leer el gasto: ${error.message}`);
  const gasto = data as unknown as GastoDeLaBase | null;
  return gasto && sePuedeDetallarElGasto(gasto) ? aGastoParaCompra(gasto) : null;
}

const SE_CORRIGIO = 'Se corrigió lo que vino';
type FilaDeLaLista = CompraDeLaBase & { motivo_anulacion: string | null };

function deLaLista(f: FilaDeLaLista, faltan: Falta[]): CompraDeLaLista {
  const fila = filaDe(f);
  const debeCentavos = fila.pagada
    ? faltan.reduce((suma, falta) => suma + falta.montoCentavos, 0)
    : (f.gastos_por_pagar?.monto_centavos ?? 0);
  return { ...fila, faltan, debeCentavos: f.anulado ? 0 : debeCentavos };
}

type FiltrosDeCompras = { mes: string; proveedorId: string | null };

/** Las recibidas del mes, del proveedor si se eligió uno, de la más nueva a la más vieja. */
function consultaDeCompras(cliente: Cliente, filtros: FiltrosDeCompras) {
  const { desde, hasta } = rangoDelMes(filtros.mes);
  const consulta = cliente
    .from('compras')
    .select(`${COLUMNAS_DE_LISTA}, motivo_anulacion`)
    .eq('estado', 'recibida')
    .gte('fecha', desde)
    .lte('fecha', hasta);
  const delProveedor =
    filtros.proveedorId && UUID.test(filtros.proveedorId)
      ? consulta.eq('proveedor_id', filtros.proveedorId)
      : consulta;
  return delProveedor
    .order('fecha', { ascending: false })
    .order('fecha_creacion', { ascending: false });
}

/**
 * Las compras de un mes (pedido 199). La versión que reemplazó una edición no se muestra: la
 * compra aparece una vez, como quedó.
 */
export async function listarCompras(
  cliente: Cliente,
  filtros: FiltrosDeCompras,
): Promise<CompraDeLaLista[]> {
  const { data, error } = await consultaDeCompras(cliente, filtros).limit(1000);
  if (error) throw new Error(`No pudimos leer las compras: ${error.message}`);
  const filas = (data as unknown as FilaDeLaLista[]).filter(
    (f) => f.motivo_anulacion !== SE_CORRIGIO,
  );
  const faltan = await loQueFaltaDe(cliente, new Map(filas.map((f) => [f.id, pagosDeLaCompra(f)])));
  return filas.map((f) => deLaLista(f, faltan.get(f.id) ?? []));
}

type ResumenLeido = {
  id: string;
  factura: string | null;
  proveedores: { nombre: string } | null;
  renglones_de_compra: {
    cantidad: number;
    formas_de_compra: { insumos: { nombre: string } | null } | null;
  }[];
};

const resumenDe = (c: ResumenLeido): ResumenDeCompra => ({
  proveedor: c.proveedores?.nombre ?? '',
  factura: c.factura,
  // Lo pedido que no llegó queda en cero: no es parte de lo que vino.
  insumos: c.renglones_de_compra
    .filter((r) => r.cantidad > 0)
    .map((r) => r.formas_de_compra?.insumos?.nombre ?? '')
    .filter(Boolean),
});

/** A quién y qué, de cada compra (pedido 205): para nombrar lo por pagar. Sin ids, nada. */
export async function resumenesDeCompras(
  cliente: Cliente,
  ids: string[],
): Promise<Map<string, ResumenDeCompra>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await cliente
    .from('compras')
    .select(
      'id, factura, proveedores(nombre), renglones_de_compra(cantidad, formas_de_compra(insumos(nombre)))',
    )
    .in('id', ids);
  if (error) throw new Error(`No pudimos leer las compras: ${error.message}`);
  const filas = (data ?? []) as unknown as ResumenLeido[];
  return new Map(filas.map((fila) => [fila.id, resumenDe(fila)]));
}
