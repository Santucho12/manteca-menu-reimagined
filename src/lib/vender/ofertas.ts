import { formatearPesos } from '../plata';
import { precioEnPaquetes, type Paquete, type Paquetes } from './cuenta';
import type { RenglonDelTicket } from './ticket';

export type Oferta = { faltan: number; seriaCentavos: number };

/**
 * Si llevando algunas más se paga menos (5 facturas salen más que la media docena): cuántas y
 * cuánto sería. Avisa y nada más; el precio no cambia (Santiago, 2026-12-21, pedido 239).
 */
export function ofertaDe(
  unidades: number,
  hoyCentavos: number,
  paquetes: Paquete[],
): Oferta | null {
  const masGrande = Math.max(0, ...paquetes.map((p) => p.unidades));
  for (let faltan = 1; faltan < masGrande; faltan += 1) {
    const seriaCentavos = precioEnPaquetes(unidades + faltan, paquetes);
    if (seriaCentavos !== null && seriaCentavos < hoyCentavos) return { faltan, seriaCentavos };
  }
  return null;
}

const porCantidad = (r: RenglonDelTicket) =>
  !!r.compartido && !!r.unidades && !r.gramos && r.precioEspecial === undefined;

function avisoDe(grupo: RenglonDelTicket[], paquetes: Paquete[]): string | null {
  const unidades = grupo.reduce((s, r) => s + r.cantidad * r.unidades!, 0);
  const sueltas = grupo.reduce((s, r) => s + r.cantidad * r.precioCentavos, 0);
  const hoy = Math.min(sueltas, precioEnPaquetes(unidades, paquetes) ?? sueltas);
  const oferta = ofertaDe(unidades, hoy, paquetes);
  if (!oferta) return null;
  return `Con ${oferta.faltan} más pagás ${formatearPesos(oferta.seriaCentavos)} en vez de ${formatearPesos(hoy)}.`;
}

/** Los avisos de la cuenta, uno por categoría que conviene completar. */
export function ofertasDeLaCuenta(ticket: RenglonDelTicket[], paquetes: Paquetes): string[] {
  return Object.entries(paquetes).flatMap(([categoria, lista]) => {
    const grupo = ticket.filter((r) => r.categoriaId === categoria && porCantidad(r));
    return grupo.length === 0 ? [] : (avisoDe(grupo, lista) ?? []);
  });
}
