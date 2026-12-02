import { sumarDias } from '../reportes/periodos';
import { quedaPorPagar } from './esquemas';

type Preguntas = { seRepite: string; yaPagado: string };

/** Lo que se carga dice si es cuando vence o cuando se pagó; al editar queda "Fecha". */
export function etiquetaDeLaFecha(nuevo: boolean, porPagar: boolean): string {
  if (!nuevo) return 'Fecha';
  return porPagar ? 'Fecha en que vence' : 'Fecha de pago';
}

/** Lo pagado mira para atrás; lo por pagar, para adelante. La fecha de un gasto de caja no se toca. */
export function atajosDeLaFecha(hoy: string, porPagar: boolean, deCaja: boolean) {
  if (deCaja) return [];
  const otro = porPagar
    ? { texto: 'Mañana', fecha: sumarDias(hoy, 1) }
    : { texto: 'Ayer', fecha: sumarDias(hoy, -1) };
  return [{ texto: 'Hoy', fecha: hoy }, otro];
}

/** Lo pagado y suelto llega hasta hoy; lo que vence o se repite puede ser más adelante. */
export function hastaDeLaFecha(hoy: string, preguntas: Preguntas): string | undefined {
  return preguntas.seRepite === 'no' && !quedaPorPagar(preguntas) ? hoy : undefined;
}
