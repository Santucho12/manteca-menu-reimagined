import { diaEnArgentina } from '../fechas';
import { todas } from '../supabase/todas';
import { sumarDias } from '../reportes/periodos';
import type { Cliente } from '../supabase/cliente';
import {
  DIAS_DE_LO_HABITUAL,
  DIAS_DE_NOVEDAD,
  type ATuFavor,
  type DatosDeProveedores,
  type GastoDeProveedor,
  type PagoVencido,
  type PedidoRecibido,
} from './casosDeProveedores';

// Lo que Inicio lee para avisar de Proveedores (pedido 125). Todo con la sesion: se pide el
// proveedor con !inner, que solo lee el admin. Por tandas, porque Supabase corta en 1000 filas.

// Lo habitual se mira antes de un pago de los ultimos dias.
const DIAS_DE_GASTOS = DIAS_DE_LO_HABITUAL + DIAS_DE_NOVEDAD;

type GastoLeido = {
  id: string;
  proveedor_id: string;
  monto_centavos: number;
  fecha: string;
  fecha_creacion: string;
  recurrente_id: string | null;
  compra_id: string | null;
  proveedores: { nombre: string };
  categoria: { es_mercaderia: boolean };
  pago: { compra_id: string | null; diferencia_de: string | null } | null;
};

const COLUMNAS_DE_GASTO =
  'id, proveedor_id, monto_centavos, fecha, fecha_creacion, recurrente_id, compra_id, proveedores!inner(nombre), categoria:categorias_de_gasto!inner(es_mercaderia), pago:gastos_por_pagar(compra_id, diferencia_de)';

const aGasto = (g: GastoLeido): GastoDeProveedor => ({
  id: g.id,
  proveedorId: g.proveedor_id,
  proveedor: g.proveedores.nombre,
  montoCentavos: g.monto_centavos,
  fecha: g.fecha,
  cargado: g.fecha_creacion,
  fijo: g.recurrente_id !== null,
  mercaderia: g.categoria.es_mercaderia,
  // El detalle puede estar en la compra o en lo por pagar que se pago (pedido 118).
  // El de lo que quedó por pagar aparte lo tiene en su compra (pedido 190).
  conDetalle: Boolean(g.compra_id ?? g.pago?.compra_id ?? g.pago?.diferencia_de),
});

async function gastos(cliente: Cliente, hoy: string): Promise<GastoDeProveedor[]> {
  const filas = await todas<GastoLeido>((desde, hasta) =>
    cliente
      .from('gastos')
      .select(COLUMNAS_DE_GASTO)
      .eq('anulado', false)
      .gte('fecha', sumarDias(hoy, -DIAS_DE_GASTOS))
      .order('id')
      .range(desde, hasta),
  );
  return filas.map(aGasto);
}

// Solo lo que se puede cargar: la base pide proveedor, union y forma activos.
async function conQueComprar(cliente: Cliente): Promise<string[]> {
  const filas = await todas<{ proveedor_id: string }>((desde, hasta) =>
    cliente
      .from('proveedores_de_formas')
      .select('proveedor_id, proveedores!inner(activo), formas_de_compra!inner(activo)')
      .eq('activo', true)
      .eq('proveedores.activo', true)
      .eq('formas_de_compra.activo', true)
      .order('id')
      .range(desde, hasta),
  );
  return [...new Set(filas.map((f) => f.proveedor_id))];
}

type VencidoLeido = {
  proveedor_id: string;
  monto_centavos: number;
  vencimiento: string;
  proveedores: { nombre: string };
};

const aVencido = (v: VencidoLeido): PagoVencido => ({
  proveedorId: v.proveedor_id,
  proveedor: v.proveedores.nombre,
  montoCentavos: v.monto_centavos,
  vencimiento: v.vencimiento,
});

// Sin un pago vigente: un pago anulado no cuenta como pago.
async function vencidas(cliente: Cliente, hoy: string): Promise<PagoVencido[]> {
  const filas = await todas<VencidoLeido>((desde, hasta) =>
    cliente
      .from('gastos_por_pagar')
      .select(
        'proveedor_id, monto_centavos, vencimiento, proveedores!inner(nombre), gastos!left(id)',
      )
      .eq('anulado', false)
      .lt('vencimiento', hoy)
      .eq('gastos.anulado', false)
      .is('gastos', null)
      .order('id')
      .range(desde, hasta),
  );
  return filas.map(aVencido);
}

type RecibidoLeido = {
  id: string;
  fecha_actualizacion: string;
  proveedor_id: string;
  proveedores: { nombre: string };
  renglones_de_compra: {
    cantidad: number;
    cantidad_pedida: number | null;
    formas_de_compra: { como_se_compra: string; insumos: { nombre: string } };
  }[];
};

const COLUMNAS_DE_RECIBIDO =
  'id, fecha_actualizacion, proveedor_id, proveedores!inner(nombre), renglones_de_compra(cantidad, cantidad_pedida, formas_de_compra!inner(como_se_compra, insumos!inner(nombre)))';

const aRecibido = (c: RecibidoLeido, conNota: Set<string>): PedidoRecibido => ({
  compraId: c.id,
  llego: diaEnArgentina(new Date(c.fecha_actualizacion)),
  conNota: conNota.has(c.id),
  proveedorId: c.proveedor_id,
  proveedor: c.proveedores.nombre,
  renglones: c.renglones_de_compra.map((r) => ({
    insumo: r.formas_de_compra.insumos.nombre,
    comoSeCompra: r.formas_de_compra.como_se_compra,
    pedida: r.cantidad_pedida,
    llego: r.cantidad,
  })),
});

/** Las compras que ya tienen una nota de crédito vigente. */
async function conNotaDeCredito(cliente: Cliente): Promise<Set<string>> {
  const filas = await todas<{ nota_de_la_compra: string | null }>((desde, hasta) =>
    cliente
      .from('gastos')
      .select('nota_de_la_compra')
      .not('nota_de_la_compra', 'is', null)
      .eq('anulado', false)
      .order('id')
      .range(desde, hasta),
  );
  return new Set(filas.flatMap((f) => f.nota_de_la_compra ?? []));
}

// Recibir es lo último que le pasa a un pedido: su fecha de actualización dice qué día llegó.
const leerRecibidos = (cliente: Cliente, hoy: string) =>
  todas<RecibidoLeido>((desde, hasta) =>
    cliente
      .from('compras')
      .select(COLUMNAS_DE_RECIBIDO)
      .eq('estado', 'recibida')
      .eq('anulado', false)
      .gte('fecha_actualizacion', `${sumarDias(hoy, -DIAS_DE_NOVEDAD)}T00:00:00-03:00`)
      .order('id')
      .range(desde, hasta),
  );

async function recibidos(cliente: Cliente, hoy: string): Promise<PedidoRecibido[]> {
  const [filas, conNota] = await Promise.all([
    leerRecibidos(cliente, hoy),
    conNotaDeCredito(cliente),
  ]);
  return filas.map((fila) => aRecibido(fila, conNota));
}

async function nombresDe(cliente: Cliente, ids: string[]): Promise<Map<string, string>> {
  const { data, error } = await cliente.from('proveedores').select('id, nombre').in('id', ids);
  if (error) throw new Error(`No pudimos leer los proveedores: ${error.message}`);
  return new Map(data.map((p) => [p.id, p.nombre]));
}

/** Con quién hay saldo a favor, de más a menos: por sus notas de crédito menos lo ya usado. */
export async function teDeben(cliente: Cliente): Promise<ATuFavor[]> {
  const { data, error } = await cliente.rpc('saldos_a_favor');
  if (error) throw new Error(`No pudimos leer los saldos a favor: ${error.message}`);
  const saldos = data.filter((s) => Number(s.saldo_centavos) > 0);
  if (saldos.length === 0) return [];
  const ids = saldos.map((s) => s.proveedor_id);
  const nombreDe = await nombresDe(cliente, ids);
  return saldos
    .map((s) => ({
      proveedorId: s.proveedor_id,
      proveedor: nombreDe.get(s.proveedor_id) ?? '',
      centavos: Number(s.saldo_centavos),
    }))
    .sort((a, b) => b.centavos - a.centavos);
}

/** Todo a la vez: cada viaje a la base suma tiempo. */
export async function leerProveedoresParaAvisar(
  cliente: Cliente,
  hoy: string,
): Promise<DatosDeProveedores> {
  const [g, c, v, r, t] = await Promise.all([
    gastos(cliente, hoy),
    conQueComprar(cliente),
    vencidas(cliente, hoy),
    recibidos(cliente, hoy),
    teDeben(cliente),
  ]);
  return { gastos: g, conQueComprar: c, vencidas: v, recibidos: r, teDeben: t };
}
