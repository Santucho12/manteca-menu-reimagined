import type { MotivoDeLaTraba } from './turnos';

/**
 * Dónde se ve la ventana del cierre: Caja, en todo salvo Cargar cierre, que tiene que poder usar;
 * el encargado y el admin, solo en Vender. Con la caja del día cerrada no hay nada para cargar: se
 * frena vender y nada más, también a Caja (pedido 240).
 */
export function trabaEnLaRuta(
  estado: string,
  ruta: string,
  motivo: MotivoDeLaTraba | null = null,
): boolean {
  if (estado === 'caja' && motivo === 'cerrada') return ruta === '/admin/vender';
  if (estado === 'caja') return ruta !== '/admin/caja';
  if (estado === 'encargado' || estado === 'admin') return ruta === '/admin/vender';
  return false;
}
