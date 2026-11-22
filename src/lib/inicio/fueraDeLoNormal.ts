import { formatearPesos } from '../plata';
import type { Aviso } from './avisos';

/**
 * Una venta de hoy avisa desde 5 veces el ticket promedio de los últimos 30 días, sin contar
 * hoy; con menos de 20 ventas en esos días el promedio no sirve (Santiago, 2026-11-21, pedido 104).
 */
export const VECES_DEL_TICKET = 5;
export const VENTAS_MINIMAS = 20;
export const DIAS_DEL_PROMEDIO = 30;

export type VentaDeHoy = { id: string; totalCentavos: number; hora: string | null };
export type VentaFueraDeLoNormal = VentaDeHoy & { veces: number };
export type FueraDeLoNormal = { ventas: VentaFueraDeLoNormal[]; promedioCentavos: number | null };

/** Lo cobrado dividido la cantidad de ventas de los días leídos; con menos de 20, nada. */
export function ticketPromedio(dias: { monto_centavos: number; ventas: number }[]): number | null {
  const ventas = dias.reduce((total, d) => total + d.ventas, 0);
  if (ventas < VENTAS_MINIMAS) return null;
  return Math.round(dias.reduce((total, d) => total + d.monto_centavos, 0) / ventas);
}

/** Las ventas de hoy de 5 veces o más el ticket promedio, de la más grande a la más chica. */
export function fueraDeLoNormal(
  ventas: VentaDeHoy[],
  promedio: number | null,
): VentaFueraDeLoNormal[] {
  if (!promedio) return [];
  return ventas
    .filter((v) => v.totalCentavos >= VECES_DEL_TICKET * promedio)
    .map((v) => ({ ...v, veces: Math.floor(v.totalCentavos / promedio) }))
    .sort((a, b) => b.totalCentavos - a.totalCentavos);
}

const promedioEnTexto = (promedio: number) =>
  `El ticket promedio de los últimos ${DIAS_DEL_PROMEDIO} días es de ${formatearPesos(promedio)}.`;

const ventaEnTexto = (v: VentaDeHoy) =>
  v.hora ? `${formatearPesos(v.totalCentavos)} a las ${v.hora}` : formatearPesos(v.totalCentavos);

function avisoDeUna(v: VentaFueraDeLoNormal, promedio: number): Aviso {
  return {
    texto: `Hoy hubo una venta de ${formatearPesos(v.totalCentavos)}, ${v.veces} veces el ticket promedio.`,
    enlace: `/admin/ventas/${v.id}`,
    detalle: `${promedioEnTexto(promedio)} Revisá que no sea un error de carga.`,
    accion: 'Revisar la venta',
    seccion: 'ventas',
    cantidad: 1,
  };
}

function avisoDeVarias(ventas: VentaFueraDeLoNormal[], promedio: number): Aviso {
  return {
    texto: `Hoy hubo ${ventas.length} ventas de ${VECES_DEL_TICKET} veces o más el ticket promedio.`,
    enlace: '/admin/ventas',
    detalle: `${ventas.map(ventaEnTexto).join(' · ')}. ${promedioEnTexto(promedio)}`,
    accion: 'Ver ventas',
    seccion: 'ventas',
    cantidad: ventas.length,
  };
}

/** El aviso de Para atender: la venta (o las ventas) de hoy muy por encima del ticket promedio. */
export function avisoDeFueraDeLoNormal(datos?: FueraDeLoNormal): Aviso[] {
  if (!datos?.promedioCentavos || datos.ventas.length === 0) return [];
  const { ventas, promedioCentavos } = datos;
  if (ventas.length === 1) return [avisoDeUna(ventas[0]!, promedioCentavos)];
  return [avisoDeVarias(ventas, promedioCentavos)];
}
