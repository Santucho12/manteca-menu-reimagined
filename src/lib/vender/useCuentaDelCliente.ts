import type { CategoriaParaVender } from './catalogo';
import type { Borrador } from './cola';
import type { TipoParaVender } from './consultas';
import type { DescuentoEscrito } from './descuento';
import { useDescuento, useEleccion, useMotivoDelPrecio, useTicket } from './useMostrador';
import { usePasos } from './usePasos';

const comoEstaba = (escrito: DescuentoEscrito | null | undefined) =>
  escrito ? { escrito, siCambiaLaSuma: escrito, sumaCentavos: 0 } : null;

/** Todo lo de la cuenta que se está cobrando; con un borrador, la venta que se corrige. */
export function useCuentaDelCliente(
  catalogo: CategoriaParaVender[],
  tipos: TipoParaVender[],
  borrador?: Borrador,
) {
  const pasos = usePasos(tipos, tipos.find((t) => t.id === borrador?.tipo)?.id ?? null);
  const ticket = useTicket(catalogo, borrador?.ticket);
  const eleccion = useEleccion(borrador?.eleccion);
  const descuento = useDescuento(ticket.totalCentavos, comoEstaba(borrador?.descuento));
  const precio = useMotivoDelPrecio(ticket.ticket, borrador?.motivoPrecio);
  const reiniciar = () => {
    ticket.vaciar();
    eleccion.reiniciar();
    descuento.reiniciar();
    precio.setMotivo('');
    pasos.reiniciar();
  };
  return { pasos, ticket, eleccion, descuento, precio, reiniciar };
}

/** Lo que se veía al cobrar, para poder corregirla si la base la rechaza. */
export const borradorDe = (cuenta: ReturnType<typeof useCuentaDelCliente>): Borrador => ({
  ticket: cuenta.ticket.ticket,
  tipo: cuenta.pasos.tipo,
  eleccion: cuenta.eleccion.eleccion,
  descuento: cuenta.descuento.abierto ? cuenta.descuento.escrito : null,
  motivoPrecio: cuenta.precio.motivo,
});
