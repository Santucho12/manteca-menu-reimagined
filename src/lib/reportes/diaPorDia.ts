import { completarPeriodo, escalaDe, type Punto } from './agrupar';
import type { Periodo } from './periodos';
import { filasDelPeriodo } from './tablaDelPeriodo';

// El día por día del dueño en Balance: lo vendido, lo gastado y lo retirado (pedido 163).

/** Lo retirado de la caja cada día: la suma de los retiros de sus cierres. */
export function retirosPorDia(cierres: { fecha: string; retirosCentavos: number }[]): Punto[] {
  const dias = new Map<string, number>();
  for (const c of cierres) {
    if (c.retirosCentavos) dias.set(c.fecha, (dias.get(c.fecha) ?? 0) + c.retirosCentavos);
  }
  return [...dias.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([clave, montoCentavos]) => ({ clave, montoCentavos, cantidad: 0 }));
}

export type FilaDelDiaPorDia = {
  clave: string;
  texto: string;
  /** El día de la semana; por mes, nada. */
  detalle: string | null;
  vendidoCentavos: number;
  gastadoCentavos: number;
  retiradoCentavos: number;
  sinMovimiento: boolean;
};

type Series = { ventas: Punto[]; gastos: Punto[]; retiros: Punto[] };
type Fila = ReturnType<typeof filasDelPeriodo>[number];

/** Una fila con lo vendido de su día o mes, y lo gastado y lo retirado en él. */
const filaDelDueno = (f: Fila, gastadoCentavos: number, retiradoCentavos: number) => ({
  clave: f.clave,
  texto: f.texto,
  detalle: f.detalle,
  vendidoCentavos: f.montoCentavos,
  gastadoCentavos,
  retiradoCentavos,
  sinMovimiento: f.montoCentavos === 0 && gastadoCentavos === 0 && retiradoCentavos === 0,
});

/**
 * Cada día del período hasta hoy (o cada mes, si el período pasa de 62 días) con lo vendido, lo
 * gastado y lo retirado de la caja. Un día sin nada va apagado.
 */
export function diaPorDia(series: Series, periodo: Periodo, hoy: string): FilaDelDiaPorDia[] {
  const escala = escalaDe(periodo);
  const montos = (puntos: Punto[]) =>
    new Map(completarPeriodo(puntos, periodo, escala, hoy).map((p) => [p.clave, p.montoCentavos]));
  const gastado = montos(series.gastos);
  const retirado = montos(series.retiros);
  const vendido = completarPeriodo(series.ventas, periodo, escala, hoy);
  return filasDelPeriodo(vendido, escala).map((f) =>
    filaDelDueno(f, gastado.get(f.clave) ?? 0, retirado.get(f.clave) ?? 0),
  );
}
