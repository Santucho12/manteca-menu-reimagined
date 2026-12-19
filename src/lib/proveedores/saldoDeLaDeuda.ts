// El saldo a favor dentro de lo que se paga en Pagar deuda (Santiago, 2026-12-17, pedido 228).
import { formatearPesos } from '../plata';

type Aviso = { texto: string | null; error: string | null };

// Santiago, 2026-12-19 (pedido 233): lo que el proveedor da por una compra no es plata para pagarla.
export const NO_PAGA_LA_SUYA =
  'La nota de crédito de una compra no se usa para pagar esa misma compra: queda a favor para las otras de este proveedor.';

/** Al pagar una compra con su nota sin usar: por qué ese saldo no se ofrece. */
export const avisoDeSuNota = (centavos: number) =>
  `Tenés ${formatearPesos(centavos)} a favor por la nota de crédito de esta compra. ` +
  'No se usa acá: queda para las otras compras de este proveedor.';

/** El saldo elegido no entra en lo que se paga sin usar la nota en su propia compra. */
export const hastaCuantoSaldo = (puedeCentavos: number) =>
  puedeCentavos > 0
    ? `Acá podés usar hasta ${formatearPesos(puedeCentavos)} del saldo a favor: ` +
      'la nota de crédito de una compra no se usa para pagar esa misma compra.'
    : NO_PAGA_LA_SUYA;

type Elegida = { montoCentavos: number; saldoUsableCentavos: number };

/** Lo que se puede usar del saldo en lo tildado, repartido como lo reparte la base. */
export function saldoParaUsar(elegidas: Elegida[], pagaCentavos: number, tieneCentavos: number) {
  let resto = pagaCentavos;
  let puede = 0;
  for (const e of elegidas) {
    const pago = Math.min(resto, e.montoCentavos);
    puede += Math.min(pago, e.saldoUsableCentavos);
    resto -= pago;
  }
  return Math.min(puede, tieneCentavos);
}

/** Todo lo tildado es la compra de la nota: el saldo no se ofrece y se dice por qué. */
export const soloLaSuya = (elegidas: Elegida[]) =>
  elegidas.length > 0 && elegidas.every((e) => e.saldoUsableCentavos === 0);

function porQueNo(usa: number, paga: number, tiene: number, puede: number): string | null {
  if (usa > tiene) return `Tiene ${formatearPesos(tiene)} a favor: no podés usar más.`;
  if (usa > paga) return 'El saldo que usás no puede pasar lo que pagás.';
  return usa > puede ? hastaCuantoSaldo(puede) : null;
}

export function saldoDeLaDeuda(
  usaCentavos: number,
  pagaCentavos: number,
  tieneCentavos: number,
  puedeCentavos = tieneCentavos,
): Aviso {
  if (usaCentavos <= 0) return { texto: null, error: null };
  const error = porQueNo(usaCentavos, pagaCentavos, tieneCentavos, puedeCentavos);
  if (error) return { texto: null, error };
  const pones = formatearPesos(pagaCentavos - usaCentavos);
  return {
    texto: `Usás ${formatearPesos(usaCentavos)} del saldo a favor y ponés ${pones}.`,
    error: null,
  };
}
