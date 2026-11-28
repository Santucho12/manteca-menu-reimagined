import { nombreDeMedio } from '../caja/pantalla';
import type { MedioDeVenta } from '../caja/resultado';
import { parteDelTotal } from './ventas';

/** Lo que devuelve reporte_ventas_por_medio: sin_medio es lo que los pagos no cubren. */
export type MedioLeido = { medio: string; ventas: number; monto_centavos: number };

const nombreDe = (medio: string) =>
  medio === 'sin_medio' ? 'Sin medio' : nombreDeMedio(medio as MedioDeVenta);

/** Cada medio con su nombre y su parte del total, en el orden de la base. */
export function mediosDelReporte(filas: MedioLeido[]) {
  const total = filas.reduce((s, f) => s + f.monto_centavos, 0);
  return filas.map((f) => ({
    clave: f.medio,
    nombre: nombreDe(f.medio),
    ventas: f.ventas,
    montoCentavos: f.monto_centavos,
    parte: parteDelTotal(f.monto_centavos, total),
  }));
}
