import type { Cliente } from '../supabase/cliente';

/** Lo que falta pagar de una compra pagada en parte, con su vencimiento (pedido 237). */
export type Falta = { montoCentavos: number; vencimiento: string };

type Quedo = {
  monto_centavos: number;
  vencimiento: string;
  diferencia_de: string;
  pagos: { id: string; anulado: boolean }[];
};

// Los ids van en la dirección del pedido: de a 100 entran.
const DE_A = 100;

const enTandas = (ids: string[]) =>
  Array.from({ length: Math.ceil(ids.length / DE_A) }, (_, i) =>
    ids.slice(i * DE_A, (i + 1) * DE_A),
  );

async function leerTanda(cliente: Cliente, pagos: string[]): Promise<Quedo[]> {
  const { data, error } = await cliente
    .from('gastos_por_pagar')
    .select('monto_centavos, vencimiento, diferencia_de, pagos:gastos(id, anulado)')
    .in('diferencia_de', pagos)
    .eq('anulado', false);
  if (error) throw new Error(`No pudimos leer lo que falta pagar: ${error.message}`);
  return data as unknown as Quedo[];
}

// Lo que dejaron por pagar estos pagos: lo que faltó al pagar en parte o lo que vino de más.
async function leerLoQueQuedo(cliente: Cliente, pagos: string[]): Promise<Quedo[]> {
  const tandas = await Promise.all(enTandas(pagos).map((ids) => leerTanda(cliente, ids)));
  return tandas.flat();
}

/** Un nivel: lo que quedó sin pagar va a su compra; lo que se pagó, al nivel siguiente. */
function repartir(quedo: Quedo[], deQuien: Map<string, string>, faltan: Map<string, Falta[]>) {
  const siguiente = new Map<string, string>();
  for (const q of quedo) {
    const compra = deQuien.get(q.diferencia_de);
    if (!compra) continue;
    const pagos = q.pagos.filter((p) => !p.anulado);
    if (pagos.length === 0) {
      const falta = { montoCentavos: q.monto_centavos, vencimiento: q.vencimiento };
      faltan.set(compra, [...(faltan.get(compra) ?? []), falta]);
    }
    for (const p of pagos) siguiente.set(p.id, compra);
  }
  return siguiente;
}

/**
 * Lo que falta de cada compra, de todas juntas: una lectura por nivel, porque lo que quedó también
 * se puede pagar en parte y deja otro. Recibe los pagos de cada compra; la que no falta, no está.
 */
export async function loQueFaltaDe(
  cliente: Cliente,
  pagosDeCadaCompra: Map<string, string[]>,
): Promise<Map<string, Falta[]>> {
  const faltan = new Map<string, Falta[]>();
  const pares = [...pagosDeCadaCompra].flatMap(([compra, pagos]) =>
    pagos.map((pago) => [pago, compra] as const),
  );
  let deQuien = new Map(pares);
  while (deQuien.size > 0) {
    deQuien = repartir(await leerLoQueQuedo(cliente, [...deQuien.keys()]), deQuien, faltan);
  }
  return faltan;
}
