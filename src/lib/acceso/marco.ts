import { enlacesDelPanel, puedeEntrar, type EnlaceDelPanel, type EstadoDeAcceso } from './estados';

export type EnlaceDelMarco = EnlaceDelPanel & { insignia: number | null };
/** Lo que hay para atender en cada seccion: los mismos casos que los avisos de Inicio. */
export type PendientesDelMarco = {
  usuarios: number;
  caja: number;
  gastos: number;
  ventas: number;
  costos: number;
  menu: number;
  'materia-prima': number;
  proveedores: number;
};

const conNumero = (n: number | undefined) => (n && n > 0 ? n : null);

/** Los enlaces del marco. Al encargado y al admin, cada seccion les dice cuanto hay para atender. */
export function enlacesDelMarco(
  estado: EstadoDeAcceso,
  pendientes: PendientesDelMarco,
): EnlaceDelMarco[] {
  const conNumeros = puedeEntrar(estado, 'encargado');
  return enlacesDelPanel(estado).map((enlace) => ({
    ...enlace,
    insignia: conNumeros ? conNumero(pendientes[enlace.clave as keyof PendientesDelMarco]) : null,
  }));
}
