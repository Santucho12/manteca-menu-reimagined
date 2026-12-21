import { fechaParaMostrar } from '../gastos/pantalla';
import type { TonoDeLaRegla } from '../panel/tonosDeLaRegla';
import { formatearPesos } from '../plata';

// Editar lo que vino (Santiago, 2026-11-30, pedido 190): lo pagado no cambia solo, y la diferencia
// con lo que vino se nombra. La base aplica la misma regla en compras_resolver_diferencia.

export const COMO_SE_RESUELVE = [
  'a_favor',
  'nota_de_credito',
  'devuelta',
  'perdida',
  'por_pagar',
  'pagada',
  'pago_menos',
] as const;
export type ComoSeResuelve = (typeof COMO_SE_RESUELVE)[number];
export type NombreDeLaDiferencia = 'a_favor' | 'perdida' | 'nota_de_credito';

type Saldo = { pagadoCentavos: number; aparteCentavos?: number; valorCentavos: number };

/** Lo pagado, más lo pagado aparte, menos lo que vino: más de cero, se pagó de más. */
export const saldoDeLaCompra = ({ pagadoCentavos, aparteCentavos = 0, valorCentavos }: Saldo) =>
  pagadoCentavos + aparteCentavos - valorCentavos;

type ParaEditar = {
  pagada: boolean;
  pagadoCentavos: number;
  aparteCentavos: number;
  /** Por pagar: lo que dice la factura, que no baja solo (pedido 229). */
  facturadoCentavos: number;
  /** Pagada en parte: lo que todavía se debe. */
  quedanCentavos: number;
};

/**
 * Pagada, lo pagado menos lo que vino; por pagar, solo si vino menos de lo facturado. Pagada en
 * parte, lo que falta ya está por pagar y sigue solo al total nuevo (pedido 241).
 */
export function saldoAlEditar(compra: ParaEditar, valorCentavos: number): number {
  if (compra.pagada) {
    const saldo = saldoDeLaCompra({ ...compra, valorCentavos });
    return saldo < 0 && compra.quedanCentavos > 0 ? 0 : saldo;
  }
  return Math.max(0, compra.facturadoCentavos - valorCentavos);
}

export type OpcionDeLaDiferencia = { valor: ComoSeResuelve; texto: string };

// Lo pagado de más queda como saldo a favor del proveedor (Santiago, 2026-12-10). Las compras viejas
// con «Me deben» o «Pérdida» se siguen mostrando como estaban.
const CON_NOTA: OpcionDeLaDiferencia = {
  valor: 'nota_de_credito',
  texto: 'Me dieron una nota de crédito',
};
// Un error de carga no es una nota: se corrige lo pagado (Santiago, 2026-12-21, pedido 241).
const DE_MENOS: OpcionDeLaDiferencia[] = [
  CON_NOTA,
  { valor: 'devuelta', texto: 'Lo cargué mal: pagué solo lo que vino' },
];
// Por pagar, también se puede pagar solo lo que vino (Santiago, 2026-12-18, pedido 230).
const DE_MENOS_POR_PAGAR: OpcionDeLaDiferencia[] = [
  { valor: 'pago_menos', texto: 'Le pago solo lo que vino' },
  CON_NOTA,
];
const DE_MAS: OpcionDeLaDiferencia[] = [
  { valor: 'por_pagar', texto: 'Lo pago después' },
  { valor: 'pagada', texto: 'Ya se lo pagué' },
];
// Corregir lo pagado cambiaría la caja: eso se hace desde Caja.
const CORRIGE_LO_PAGADO: ComoSeResuelve[] = ['devuelta', 'pagada'];

/** Qué se puede elegir según para qué lado da la diferencia; si da lo mismo, nada. */
export function opcionesDeLaDiferencia(
  saldo: number,
  deCaja: boolean,
  pagada = true,
): OpcionDeLaDiferencia[] {
  const deMenos = pagada ? DE_MENOS : DE_MENOS_POR_PAGAR;
  const opciones = saldo > 0 ? deMenos : saldo < 0 ? DE_MAS : [];
  return opciones.filter((o) => !deCaja || !CORRIGE_LO_PAGADO.includes(o.valor));
}

export type DiferenciaElegida = { como: ComoSeResuelve | ''; vencimiento: string };

/** Lo elegido vale solo si es una opción de la diferencia de ahora: si cambió de lado, se borra. */
export function diferenciaValida(
  elegida: DiferenciaElegida,
  saldo: number,
  deCaja: boolean,
  pagada = true,
): DiferenciaElegida {
  const vale = opcionesDeLaDiferencia(saldo, deCaja, pagada).some((o) => o.valor === elegida.como);
  return vale ? elegida : { como: '', vencimiento: '' };
}

/** Con diferencia y sin una opción que valga para ese lado, no se guarda (pedido 196). */
export const faltaElegirQuePaso = (
  elegida: DiferenciaElegida,
  saldo: number,
  deCaja: boolean,
  pagada = true,
) => saldo !== 0 && diferenciaValida(elegida, saldo, deCaja, pagada).como === '';

/** Adónde baja la pantalla si falta elegir, y lo que dice en rojo. */
export const ID_DE_LA_DIFERENCIA = 'la-diferencia';
export const FALTA_QUE_PASO = 'Elegí qué pasó con la diferencia.';

export function textoDeLaDiferencia(saldo: number, pagada = true): string {
  const monto = formatearPesos(Math.abs(saldo));
  if (!pagada) return `La factura dice ${monto} más de lo que vino.`;
  return saldo > 0
    ? `Pagaste ${monto} más de lo que vino.`
    : `Vino ${monto} más de lo que pagaste.`;
}

export type Aparte = { montoCentavos: number; pagado: boolean; vencimiento: string };
export type LineaDelPago = {
  titulo: string;
  detalle: string;
  montoCentavos: number;
  tono: TonoDeLaRegla;
};
type DatosDelPago = {
  valorCentavos: number;
  pagadoCentavos: number;
  aparte: Aparte[];
  diferencia: NombreDeLaDiferencia | null;
};

const lineaDeAparte = ({ montoCentavos, pagado, vencimiento }: Aparte): LineaDelPago =>
  pagado
    ? {
        titulo: 'Pagado aparte',
        detalle: 'Lo que quedaba por pagar.',
        montoCentavos,
        tono: 'bien',
      }
    : {
        titulo: 'Queda por pagar',
        detalle: `Vence el ${fechaParaMostrar(vencimiento)}.`,
        montoCentavos,
        tono: 'naranja',
      };

const NOMBRES: Record<NombreDeLaDiferencia | 'sin', Omit<LineaDelPago, 'montoCentavos'>> = {
  a_favor: {
    titulo: 'Te deben',
    detalle: 'Pagaste más de lo que vino: queda hasta que lo traigan o te devuelvan el dinero.',
    tono: 'naranja',
  },
  nota_de_credito: {
    titulo: 'Nota de crédito',
    detalle: 'Te dieron una nota de crédito: queda como saldo a favor del proveedor.',
    tono: 'bien',
  },
  perdida: { titulo: 'Pérdida', detalle: 'Pagado y no vino: no se recupera.', tono: 'mal' },
  sin: { titulo: 'Sin resolver', detalle: 'Editá lo que vino y decí qué pasó.', tono: 'mal' },
};

function lineaDelSaldo(saldo: number, diferencia: NombreDeLaDiferencia | null): LineaDelPago[] {
  if (saldo === 0) return [];
  const nombre = NOMBRES[saldo > 0 && diferencia ? diferencia : 'sin'];
  return [{ ...nombre, montoCentavos: Math.abs(saldo) }];
}

/** Lo pagado y lo que quedó de la diferencia, debajo de lo que vino; si da lo mismo, nada. */
export function lineasDelPago(datos: DatosDelPago): LineaDelPago[] {
  const aparteCentavos = datos.aparte.reduce((suma, a) => suma + a.montoCentavos, 0);
  const saldo = saldoDeLaCompra({ ...datos, aparteCentavos });
  if (saldo === 0 && datos.aparte.length === 0) return [];
  const pagaste: LineaDelPago = {
    titulo: 'Pagaste',
    detalle: 'Lo que salió al pagarla.',
    montoCentavos: datos.pagadoCentavos,
    tono: 'apagado',
  };
  return [pagaste, ...datos.aparte.map(lineaDeAparte), ...lineaDelSaldo(saldo, datos.diferencia)];
}

/** En la ficha de lo por pagar: con una nota de crédito se debe la factura, no lo que vino. */
export function notaDeLoPorPagar(
  valorCentavos: number,
  debeCentavos: number,
  conNota: boolean,
): string {
  const vino = formatearPesos(valorCentavos);
  if (debeCentavos <= valorCentavos) return `Total ${vino}: es lo que se debe.`;
  if (!conNota)
    return `Vino por ${vino} y se deben ${formatearPesos(debeCentavos)}: editá la compra y decí qué pasó con la diferencia.`;
  return `Vino por ${vino} y se debe la factura, ${formatearPesos(debeCentavos)}: la diferencia quedó a tu favor.`;
}

/** Editar una compra por pagar: si vino menos, se sigue debiendo la factura (pedido 229). */
export function resumenPorPagar(facturadoCentavos: number, saldo: number, como = ''): string {
  if (saldo <= 0 || como === 'pago_menos') return 'Lo que queda por pagar pasa a ser este total.';
  return `Le seguís debiendo ${formatearPesos(facturadoCentavos)}, lo que dice la factura. La diferencia queda a tu favor.`;
}

/** Editar una compra ya pagada: cuánto se pagó de más o de menos, o cuánto queda por pagar. */
export function resumenDeLoPagado(compra: ParaEditar, valorCentavos: number): string {
  const saldo = saldoDeLaCompra({ ...compra, valorCentavos });
  if (saldo === 0) return 'Da lo mismo que lo pagado.';
  if (saldo < 0 && compra.quedanCentavos > 0) return `Quedan por pagar ${formatearPesos(-saldo)}.`;
  return textoDeLaDiferencia(saldo);
}
