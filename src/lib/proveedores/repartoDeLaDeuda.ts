// Lo que dice la ventana de Pagar deuda antes de guardar (pedido 227): el monto va a lo tildado,
// de lo más viejo a lo más nuevo, como lo reparte la base.
import { formatearPesos } from '../plata';

type Elegida = { clave: string; montoCentavos: number };
type Reparto = { debeCentavos: number; texto: string | null; error: string | null };

const ORDINALES = ['primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta'];

function enteras(elegidas: Elegida[], montoCentavos: number) {
  let resto = montoCentavos;
  let cuantas = 0;
  for (const e of elegidas) {
    if (resto < e.montoCentavos) break;
    resto -= e.montoCentavos;
    cuantas += 1;
  }
  return { cuantas, resto };
}

function textoDelReparto(cuantas: number, parcial: number, queda: number, total: number) {
  const lasEnteras = cuantas === total && total > 1 ? `las ${total}` : `${cuantas}`;
  const dePrimera = `${formatearPesos(parcial)} de la ${ORDINALES[cuantas] ?? `${cuantas + 1}ª`}`;
  const partes = [cuantas > 0 ? (parcial ? `${cuantas} enteras` : lasEnteras) : null];
  if (parcial) partes.push(dePrimera);
  const cola = queda ? `Le quedan ${formatearPesos(queda)}.` : 'No le queda deuda.';
  return `Pagás ${partes.filter(Boolean).join(' y ')}. ${cola}`;
}

export function repartoDeLaDeuda(elegidas: Elegida[], montoCentavos: number): Reparto {
  const debeCentavos = elegidas.reduce((suma, e) => suma + e.montoCentavos, 0);
  if (elegidas.length === 0) return { debeCentavos, texto: null, error: 'Tildá lo que pagás.' };
  if (montoCentavos > debeCentavos)
    return {
      debeCentavos,
      texto: null,
      error: `Le debés ${formatearPesos(debeCentavos)}: no le podés pagar más.`,
    };
  if (montoCentavos <= 0) return { debeCentavos, texto: null, error: null };
  const { cuantas, resto } = enteras(elegidas, montoCentavos);
  const queda = debeCentavos - montoCentavos;
  return {
    debeCentavos,
    texto: textoDelReparto(cuantas, resto, queda, elegidas.length),
    error: null,
  };
}
