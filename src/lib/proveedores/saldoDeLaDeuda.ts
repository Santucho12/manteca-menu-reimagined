// El saldo a favor dentro de lo que se paga en Pagar deuda (Santiago, 2026-12-17, pedido 228).
import { formatearPesos } from '../plata';

type Aviso = { texto: string | null; error: string | null };

export function saldoDeLaDeuda(
  usaCentavos: number,
  pagaCentavos: number,
  tieneCentavos: number,
): Aviso {
  if (usaCentavos <= 0) return { texto: null, error: null };
  if (usaCentavos > tieneCentavos)
    return {
      texto: null,
      error: `Tiene ${formatearPesos(tieneCentavos)} a favor: no podés usar más.`,
    };
  if (usaCentavos > pagaCentavos)
    return { texto: null, error: 'El saldo que usás no puede pasar lo que pagás.' };
  const pones = formatearPesos(pagaCentavos - usaCentavos);
  return {
    texto: `Usás ${formatearPesos(usaCentavos)} del saldo a favor y ponés ${pones}.`,
    error: null,
  };
}
