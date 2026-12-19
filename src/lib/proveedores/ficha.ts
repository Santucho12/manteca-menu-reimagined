import { fechaParaMostrar } from '../gastos/pantalla';
import { dentroDeLosProximos, itemsPorPagar, type Pendiente } from '../gastos/porPagar';

// Lo que muestra la ficha de un proveedor (Santiago, 2026-11-26, pedido 124).

export type Deuda = {
  clave: string;
  nombre: string;
  montoCentavos: number;
  vence: string;
  vencida: boolean;
  /** A Gastos con el pago abierto; null si Gastos todavia no lo muestra. */
  enlace: string | null;
  /** Pagado en parte: «Faltan $X de $Y» (pedido 227). */
  parcial: string | null;
  /** Lo que se le puede usar del saldo a favor: sin la nota de esa misma compra (pedido 233). */
  saldoUsableCentavos: number;
};

/** Lo anotado a este proveedor sin pagar, lo que vence antes primero. */
export function deudasDelProveedor(
  pendientes: Pendiente[],
  suyas: Set<string>,
  hoy: string,
): Deuda[] {
  const items = itemsPorPagar(
    pendientes.filter((p) => suyas.has(p.id)),
    [],
  );
  // Proximos pagos de Gastos solo lista lo vencido y lo de los proximos 30 dias.
  const enGastos = new Set(dentroDeLosProximos(items, hoy).map((i) => i.clave));
  return items.map(({ clave, nombre, montoCentavos, fecha, parcial, saldoAFavorCentavos }) => {
    const vencida = fecha < hoy;
    const vence = `${vencida ? 'Venció' : 'Vence'} el ${fechaParaMostrar(fecha)}`;
    const enlace = enGastos.has(clave) ? `/admin/gastos?pagar=${clave}` : null;
    const deuda = { clave, nombre, montoCentavos, vence, vencida, enlace };
    return { ...deuda, parcial: parcial ?? null, saldoUsableCentavos: saldoAFavorCentavos ?? 0 };
  });
}

/** Desactivado, sus pedidos no se pueden recibir: el aviso lo dice antes. */
export function textoDePedidosPendientes(cuantos: number): string | null {
  if (cuantos === 0) return null;
  return cuantos === 1
    ? 'Tiene 1 pedido sin recibir. Si lo desactivás, no lo vas a poder recibir salvo que lo reactives.'
    : `Tiene ${cuantos} pedidos sin recibir. Si lo desactivás, no los vas a poder recibir salvo que los reactives.`;
}
