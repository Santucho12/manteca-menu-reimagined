import { formatearPesos } from '../plata';
import type { Cliente } from '../supabase/cliente';
import { compraPorId, type Compra } from './consultas';
import { estadoDelPago } from './pantalla';

/** Lo pagado de una compra, cuánto de eso fue con saldo a favor y lo que falta (pedido 235). */
export type LoPagado = { pagadoCentavos: number; conSaldoCentavos: number; quedanCentavos: number };
export type CompraConSuPago = { compra: Compra; pago: LoPagado | null };

type Pago = {
  id: string;
  anulado: boolean;
  monto_centavos: number;
  credito_usado_centavos: number;
};
type PorPagar = { monto_centavos: number; pagos: Pago[] };

const NADA: LoPagado = { pagadoCentavos: 0, conSaldoCentavos: 0, quedanCentavos: 0 };
const DEL_PAGO = 'id, anulado, monto_centavos, credito_usado_centavos';
const vigentes = (pagos: Pago[]) => pagos.filter((p) => !p.anulado);
const sumar = (montos: number[]) => montos.reduce((total, monto) => total + monto, 0);

async function leerElPago(cliente: Cliente, id: string): Promise<Pago[]> {
  const { data, error } = await cliente.from('gastos').select(DEL_PAGO).eq('id', id);
  if (error) throw new Error(`No pudimos leer el pago: ${error.message}`);
  return vigentes(data as unknown as Pago[]);
}

// Lo que esos pagos dejaron por pagar: lo que faltó al pagar en parte o lo que vino de más.
async function leerLoQueQuedo(cliente: Cliente, pagos: Pago[]): Promise<PorPagar[]> {
  const ids = pagos.map((p) => p.id);
  const { data, error } = await cliente
    .from('gastos_por_pagar')
    .select(`monto_centavos, pagos:gastos(${DEL_PAGO})`)
    .in('diferencia_de', ids)
    .eq('anulado', false);
  if (error) throw new Error(`No pudimos leer lo que falta pagar: ${error.message}`);
  return data as unknown as PorPagar[];
}

/** Suma estos pagos y los de lo que dejaron por pagar, que también se puede pagar en partes. */
async function seguirLosPagos(cliente: Cliente, pagos: Pago[]): Promise<LoPagado> {
  if (pagos.length === 0) return NADA;
  const quedo = await leerLoQueQuedo(cliente, pagos);
  const sinPagar = quedo.filter((q) => vigentes(q.pagos).length === 0);
  const despues = await seguirLosPagos(
    cliente,
    quedo.flatMap((q) => vigentes(q.pagos)),
  );
  return {
    pagadoCentavos: sumar(pagos.map((p) => p.monto_centavos)) + despues.pagadoCentavos,
    conSaldoCentavos: sumar(pagos.map((p) => p.credito_usado_centavos)) + despues.conSaldoCentavos,
    quedanCentavos: sumar(sinPagar.map((q) => q.monto_centavos)) + despues.quedanCentavos,
  };
}

/** Una compra para su ficha, con lo que se pagó. Anulada o sin pagar, solo la compra. */
export async function compraConSuPago(
  cliente: Cliente,
  id: string,
): Promise<CompraConSuPago | null> {
  const compra = await compraPorId(cliente, id);
  if (!compra) return null;
  const pagoId = compra.anulado ? null : (compra.gastoId ?? compra.pagoId);
  const pagos = pagoId ? await leerElPago(cliente, pagoId) : [];
  return { compra, pago: pagos.length > 0 ? await seguirLosPagos(cliente, pagos) : null };
}

/** «Pagaste $X ($Y con saldo a favor). Faltan $Z.»: lo del saldo y lo que falta, solo si hay. */
export function textoDeLoPagado(pago: LoPagado): string {
  const conSaldo = pago.conSaldoCentavos
    ? ` (${formatearPesos(pago.conSaldoCentavos)} con saldo a favor)`
    : '';
  const faltan = pago.quedanCentavos ? ` Faltan ${formatearPesos(pago.quedanCentavos)}.` : '';
  return `Pagaste ${formatearPesos(pago.pagadoCentavos)}${conSaldo}.${faltan}`;
}

type FilaConPago = Parameters<typeof estadoDelPago>[0];

/** Como en la lista, salvo que falte pagar algo: ahí no dice que está pagada. */
export function estadoDeLaCompra(compra: FilaConPago, pago: LoPagado | null, hoy: string) {
  if (!pago?.quedanCentavos) return estadoDelPago(compra, hoy);
  return { texto: 'Pagada en parte', tono: 'naranja' as const };
}
