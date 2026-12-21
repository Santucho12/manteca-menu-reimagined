import { centavosDeCaja } from '../caja/esquemas';
import type { Medio } from '../caja/resultado';
import { nombreDeMedio } from '../caja/pantalla';
import { formatearPesos } from '../plata';
import { pagosDelCobro, vueltoDe, type Cobro, type PagoDelMostrador } from './pagos';

/** Lo que eligió quien cobra en la pantalla, todavía sin validar. */
export type EleccionDeCobro = {
  medio: Medio | null;
  dosMedios: boolean;
  segundoMedio: Medio | null;
  /** Lo que va con el primer medio, como se escribió: "5.000". */
  primeroEscrito: string;
};

/** El cobro elegido, o null mientras falte elegir un medio o escribir cuánto va en el primero. */
export function cobroElegido(eleccion: EleccionDeCobro): Cobro | null {
  const { medio, segundoMedio } = eleccion;
  if (!medio) return null;
  if (!eleccion.dosMedios) return { medio };
  // Vacío es que todavía no se escribió, no $0 como en la caja.
  const escrito = eleccion.primeroEscrito.trim();
  const monto = escrito === '' ? undefined : centavosDeCaja(escrito);
  if (!segundoMedio || monto === undefined) return null;
  return { medio, segundoMedio, montoDelPrimeroCentavos: monto };
}

/** Lo que muestra la pantalla al cobrar: los pagos listos, por qué no, y el vuelto. */
export type EstadoDelCobro = {
  pagos: PagoDelMostrador[] | null;
  aviso: string | null;
  /** Lo que falta para poder cobrar, al lado del botón (pedido 239). */
  falta: string | null;
  vuelto: string | null;
};

function textoDelVuelto(pagos: PagoDelMostrador[], pagaConEscrito: string): string | null {
  const pagaCon = pagaConEscrito.trim() === '' ? undefined : centavosDeCaja(pagaConEscrito);
  if (pagaCon === undefined || !pagos.some((p) => p.medio === 'efectivo')) return null;
  const vuelto = vueltoDe(pagos, pagaCon);
  return vuelto.ok ? `Vuelto: ${formatearPesos(vuelto.datos)}` : vuelto.mensaje;
}

function faltaElegir(eleccion: EleccionDeCobro): string {
  if (!eleccion.medio) return 'Elegí cómo paga.';
  return eleccion.primeroEscrito.trim() === '' || eleccion.segundoMedio
    ? 'Escribí cuánto va con el primer medio.'
    : 'Elegí el segundo medio.';
}

/** Lo primero que falta para poder confirmar, en el orden de la pantalla. */
export const loQueFalta = (faltas: (string | null)[]): string | null =>
  faltas.find((falta) => falta !== null) ?? null;

export function estadoDelCobro(
  totalCentavos: number,
  eleccion: EleccionDeCobro,
  pagaConEscrito: string,
): EstadoDelCobro {
  const nada = { pagos: null, aviso: null, vuelto: null };
  if (totalCentavos <= 0) return { ...nada, falta: 'Sumá al menos un producto.' };
  const cobro = cobroElegido(eleccion);
  if (!cobro) return { ...nada, falta: faltaElegir(eleccion) };
  const pagos = pagosDelCobro(totalCentavos, cobro);
  if (!pagos.ok)
    return { ...nada, aviso: pagos.mensaje, falta: 'Revisá cuánto va con cada medio.' };
  const vuelto = textoDelVuelto(pagos.datos, pagaConEscrito);
  return { pagos: pagos.datos, aviso: null, falta: null, vuelto };
}

/** Con dos medios, lo que resta del total va con el segundo: se calcula, no se escribe. */
export function textoDelSegundo(pagos: PagoDelMostrador[] | null): string | null {
  const segundo = pagos?.[1];
  if (!segundo) return null;
  return `Con ${nombreDeMedio(segundo.medio)} van ${formatearPesos(segundo.montoCentavos)}.`;
}
