/**
 * Lo que se le paga a un proveedor por una forma de compra (Santiago, 2026-11-24, pedido 114):
 * el precio de referencia vale hasta la primera compra; desde ahi se ve el de la ultima compra,
 * con la aclaracion. La referencia no se pisa: si se anula esa compra, vuelve sola.
 */
export type UltimoPagado = { precioCentavos: number; fecha: string; compraId: string };
export type PrecioQueSeVe = {
  centavos: number | null;
  origen: 'compra' | 'referencia' | null;
  fecha: string | null;
  compraId: string | null;
};

export const claveDePrecio = (formaId: string, proveedorId: string) => `${formaId}|${proveedorId}`;

export function precioQueSeVe(
  referenciaCentavos: number | null,
  ultimo: UltimoPagado | undefined,
): PrecioQueSeVe {
  if (ultimo) {
    const { precioCentavos, fecha, compraId } = ultimo;
    return { centavos: precioCentavos, origen: 'compra', fecha, compraId };
  }
  const origen = referenciaCentavos === null ? null : 'referencia';
  return { centavos: referenciaCentavos, origen, fecha: null, compraId: null };
}

export function textoDelPrecio(precio: PrecioQueSeVe): string {
  if (precio.origen === 'compra' && precio.fecha) {
    const [, mes, dia] = precio.fecha.split('-');
    return `De la compra del ${dia}/${mes}`;
  }
  return precio.origen === 'referencia' ? 'Precio de referencia' : 'Sin precio';
}
