import { formatearPesos } from '../plata';
import { VALORES } from './diccionario';

const MAXIMO = 3;

type Renglon = { descripcion: string | null; cantidad: number | string };
type Pago = { medio: string; monto_centavos: number };

const cantidadEscrita = (cantidad: number | string) => String(Number(cantidad)).replace('.', ',');

/** Lo que llevó una venta: «Café × 2, Medialuna × 1»; con más de tres, cuántos más. */
export function productosDeLaVenta(renglones: Renglon[]): string {
  const vistos = renglones
    .slice(0, MAXIMO)
    .map((r) => `${r.descripcion ?? 'Producto'} × ${cantidadEscrita(r.cantidad)}`);
  const mas = renglones.length - vistos.length;
  return `${vistos.join(', ')}${mas > 0 ? ` y ${mas} más` : ''}`;
}

/** Cómo se pagó una venta: «Efectivo $5.000,00 + Tarjeta de crédito $3.400,00». */
export function pagosDeLaVenta(pagos: Pago[]): string {
  return pagos
    .map((p) => `${VALORES[p.medio] ?? p.medio} ${formatearPesos(p.monto_centavos)}`)
    .join(' + ');
}
