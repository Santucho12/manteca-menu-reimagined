import { montoParaEditar } from '../gastos/plata';
import { enlaceDeLaCompra } from './destino';
import { contenidoParaEditar } from '../materia-prima/esquemas';
import type { Cliente } from '../supabase/cliente';
import type { NombreDeLaDiferencia } from './diferencia';
import type { DatosDeLoQueVino } from './esquemas';
import { partesDelPago, sumarPartes } from './partes';

// Lo que lee la pantalla de Editar lo que vino (Santiago, 2026-11-30, pedido 190).

type Pago = {
  id: string;
  monto_centavos: number;
  anulado: boolean;
  cierre_id: string | null;
  anotado_en_el_turno: boolean;
};
type CompraDeLaBase = {
  id: string;
  estado: string;
  anulado: boolean;
  proveedor_id: string;
  fecha: string;
  factura: string | null;
  otros_cargos_centavos: number;
  diferencia: NombreDeLaDiferencia | null;
  proveedor: { nombre: string } | null;
  detalle: { forma_de_compra_id: string; cantidad: number; precio_unitario_centavos: number }[];
  gasto: Pago | null;
  por_pagar: { id: string; anulado: boolean; monto_centavos: number; pagos: Pago[] } | null;
};

export type CompraParaEditar = {
  compraId: string;
  proveedorId: string;
  proveedor: string;
  fecha: string;
  factura: string | null;
  inicial: DatosDeLoQueVino;
  /** Pagada, lo pagado no cambia solo; por pagar, lo que se debe sigue a lo que vino. */
  pagada: boolean;
  pagadoCentavos: number;
  /** Lo que quedó por pagar aparte y ya se pagó: suma a lo pagado. */
  aparteCentavos: number;
  /** Pagada en parte: lo que todavía se debe, que sigue solo a lo que vino (pedido 241). */
  quedanCentavos: number;
  /** Por pagar: lo que dice la factura; si vino menos, la diferencia es nota de crédito (pedido 229). */
  facturadoCentavos: number;
  deCaja: boolean;
  pagoId: string | null;
  porPagarId: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEL_PAGO = 'id, monto_centavos, anulado, cierre_id, anotado_en_el_turno';
const COLUMNAS =
  'id, estado, anulado, proveedor_id, fecha, factura, otros_cargos_centavos, diferencia, ' +
  'proveedor:proveedores(nombre), ' +
  'detalle:renglones_de_compra(forma_de_compra_id, cantidad, precio_unitario_centavos), ' +
  `gasto:gastos!compras_gasto_id_fkey(${DEL_PAGO}), ` +
  `por_pagar:gastos_por_pagar!compras_por_pagar_id_fkey(id, anulado, monto_centavos, pagos:gastos(${DEL_PAGO}))`;

const vigente = (pago: Pago | null | undefined) => (pago && !pago.anulado ? pago : null);

function inicialDe(c: CompraDeLaBase): DatosDeLoQueVino {
  return {
    compraId: c.id,
    // Lo pedido que no llegó queda en cero: no es un artículo de lo que vino.
    renglones: c.detalle
      .filter((r) => r.cantidad > 0)
      .map((r) => ({
        formaId: r.forma_de_compra_id,
        cantidad: contenidoParaEditar(r.cantidad),
        precio: montoParaEditar(r.precio_unitario_centavos),
      })),
    otrosCargos: c.otros_cargos_centavos > 0 ? montoParaEditar(c.otros_cargos_centavos) : '',
    factura: c.factura ?? '',
    diferencia: { como: c.diferencia ?? '', vencimiento: '' },
  };
}

type Partes = ReturnType<typeof sumarPartes>;

function paraEditar(c: CompraDeLaBase, pago: Pago | null, partes: Partes) {
  return {
    compraId: c.id,
    proveedorId: c.proveedor_id,
    proveedor: c.proveedor?.nombre ?? '',
    fecha: c.fecha,
    factura: c.factura,
    inicial: inicialDe(c),
    pagada: pago !== null,
    pagadoCentavos: pago?.monto_centavos ?? 0,
    ...partes,
    facturadoCentavos: c.por_pagar?.monto_centavos ?? 0,
    deCaja: Boolean(pago && (pago.cierre_id || pago.anotado_en_el_turno)),
    pagoId: pago?.id ?? null,
    porPagarId: c.por_pagar?.id ?? null,
  };
}

/** Una compra recibida y vigente, con lo que vino y lo pagado; si no se puede editar, nada. */
export async function compraParaEditar(
  cliente: Cliente,
  id: string,
): Promise<CompraParaEditar | null> {
  if (!UUID.test(id)) return null;
  const { data, error } = await cliente.from('compras').select(COLUMNAS).eq('id', id).maybeSingle();
  if (error) throw new Error(`No pudimos leer la compra: ${error.message}`);
  const c = data as unknown as CompraDeLaBase | null;
  if (!c || c.anulado || c.estado !== 'recibida') return null;
  const pago = vigente(c.gasto) ?? vigente(c.por_pagar?.pagos.find((p) => !p.anulado));
  if (!pago && !c.por_pagar) return null;
  const partes = await partesDelPago(cliente, pago ? [pago.id] : []);
  return paraEditar(c, pago, sumarPartes(partes));
}

/** Desde dónde se abrió: la ventana de pago, la ficha de su gasto o, si no, la de la compra. */
export type DesdeDonde = 'pago' | 'gasto' | null;

export function desdeDonde({ pagar, desde }: { pagar?: string; desde?: string }): DesdeDonde {
  if (pagar !== undefined) return 'pago';
  return desde === 'gasto' ? 'gasto' : null;
}

/**
 * Al guardar o al volver, al lugar del que se vino: la ficha de la compra o la ventana de pago
 * (pedido 199), o la ficha del gasto, pagado o por pagar (pedido 232).
 */
export function adondeVolver(
  compra: Pick<CompraParaEditar, 'compraId' | 'porPagarId' | 'pagoId'>,
  desde: DesdeDonde = null,
): string {
  const { compraId, porPagarId, pagoId } = compra;
  if (desde === 'pago' && porPagarId) return `/admin/gastos?pagar=${porPagarId}`;
  if (desde === 'gasto' && pagoId) return `/admin/gastos/${pagoId}`;
  if (desde === 'gasto' && porPagarId) return `/admin/gastos/por-pagar/${porPagarId}`;
  return enlaceDeLaCompra(compraId);
}

/**
 * Después de guardar, si todavía se debe, a la ventana de pago abierta: se corrige lo que vino
 * para terminar de pagarla (Santiago, 2026-12-22, pedido 244). Volver sin guardar no cambia.
 */
export function alGuardar(
  compra: Pick<CompraParaEditar, 'compraId' | 'porPagarId' | 'pagoId'>,
  desde: DesdeDonde = null,
): string {
  const sinPagar = compra.porPagarId && !compra.pagoId;
  if (desde !== null && sinPagar) return `/admin/gastos?pagar=${compra.porPagarId}`;
  return adondeVolver(compra, desde);
}
