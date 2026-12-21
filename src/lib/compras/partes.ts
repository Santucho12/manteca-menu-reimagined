import type { Cliente } from '../supabase/cliente';
import type { Aparte } from './diferencia';

type Pago = { id: string; anulado: boolean; monto_centavos: number };
type Quedo = { monto_centavos: number; vencimiento: string; pagos: Pago[] };

const vigenteDe = (q: Quedo) => q.pagos.find((p) => !p.anulado);

async function leerLoQueQuedo(cliente: Cliente, pagos: string[]): Promise<Quedo[]> {
  const { data, error } = await cliente
    .from('gastos_por_pagar')
    .select('monto_centavos, vencimiento, pagos:gastos(id, anulado, monto_centavos)')
    .in('diferencia_de', pagos)
    .eq('anulado', false)
    .order('fecha_creacion');
  if (error) throw new Error(`No pudimos leer lo que quedó por pagar: ${error.message}`);
  return data as unknown as Quedo[];
}

// Pagado, lo que salió de verdad: se pudo pagar una parte y dejar otra por pagar.
const parteDe = (q: Quedo): Aparte => {
  const pago = vigenteDe(q);
  return {
    montoCentavos: pago?.monto_centavos ?? q.monto_centavos,
    pagado: pago !== undefined,
    vencimiento: q.vencimiento,
  };
};

/**
 * Lo que estos pagos dejaron por pagar, pagado o no, hasta el final: cada parte se puede pagar en
 * partes y deja otra (pedido 241). La base lo sigue igual, en compras_lo_que_quedo.
 */
export async function partesDelPago(cliente: Cliente, pagos: string[]): Promise<Aparte[]> {
  if (pagos.length === 0) return [];
  const quedo = await leerLoQueQuedo(cliente, pagos);
  const siguientes = quedo.flatMap((q) => vigenteDe(q)?.id ?? []);
  return [...quedo.map(parteDe), ...(await partesDelPago(cliente, siguientes))];
}

/** Lo pagado aparte y lo que todavía se debe de una compra ya pagada. */
export function sumarPartes(partes: Aparte[]) {
  const sumar = (pagado: boolean) =>
    partes.filter((p) => p.pagado === pagado).reduce((suma, p) => suma + p.montoCentavos, 0);
  return { aparteCentavos: sumar(true), quedanCentavos: sumar(false) };
}
