/**
 * Quién cobró una venta. Una cuenta que volvió a Pendiente ya no se deja leer: su venta no la cobró
 * «el sistema», y eso es lo que se leía (pedido 243). Nulo si no la cargó una persona.
 */
export function quienCobro(nombre: string | undefined, creadoPor: string | null): string | null {
  return nombre ?? (creadoPor ? 'una cuenta que ya no tiene rol' : null);
}
