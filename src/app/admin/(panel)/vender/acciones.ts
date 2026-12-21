'use server';

import { ejecutarAccion } from '@/lib/acceso/servidor';
import { descartarVentaSinMandar, guardarVentaDelMostrador } from '@/lib/vender/escritura';
import { esquemaVentaDelMostrador, esquemaVentaDescartada } from '@/lib/vender/esquemas';

/** Caja o el admin cobran en el mostrador: la venta queda a nombre de la sesión. */
export async function venderDesdeElMostrador(datos: unknown) {
  return ejecutarAccion('caja', esquemaVentaDelMostrador, datos, ({ cliente }, venta) =>
    guardarVentaDelMostrador(cliente, venta),
  );
}

/** Una venta que quedó en el equipo y no va: se anota en Auditoría y sale de la cola. */
export async function descartarLaVenta(datos: unknown) {
  return ejecutarAccion('caja', esquemaVentaDescartada, datos, ({ cliente }, venta) =>
    descartarVentaSinMandar(cliente, venta),
  );
}
