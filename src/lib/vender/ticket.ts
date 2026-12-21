import { cuentaDelTicket, type Cuenta, type Paquetes } from './cuenta';

/** Un producto en una forma de venta, con el precio del menú que ve quien vende. */
export type ItemDelCatalogo = {
  productoId: string;
  presentacionId: string;
  nombre: string;
  presentacion: string;
  precioCentavos: number;
  /** Para la docena variada y el peso (pedido 102): la categoría y cuánto es la forma. */
  categoriaId?: string;
  unidades?: number | null;
  /** Los gramos de la forma en el menú (Por cuarto = 250): si tiene, se vende por peso. */
  gramosDeLaForma?: number | null;
  compartido?: boolean;
  /** Una cantidad de la categoría sin elegir cuáles: se arma después de cobrar (pedido 102). */
  surtida?: boolean;
};

/** Lo que tenía un renglón en la venta que se está corrigiendo (pedido 239). */
export type Guardado = {
  id: string;
  cantidad: number;
  gramos?: number;
  precioEspecial?: number;
  subtotalCentavos: number;
  /** Cuántos renglones de su categoría tenía la venta. */
  deLaCategoria: number;
};

/** Un renglón del ticket; lo que va por peso lleva lo que se pesó, en gramos. */
/** precioEspecial: el precio escrito a mano para este renglón (promo, Pedidos Ya), pedido 102. */
export type RenglonDelTicket = ItemDelCatalogo & {
  cantidad: number;
  gramos?: number;
  precioEspecial?: number;
  guardado?: Guardado;
};

type Buscado = Pick<ItemDelCatalogo, 'productoId' | 'presentacionId'> & { guardado?: Guardado };

/**
 * Un renglón por producto y forma de venta: la docena y la unidad van separadas. Los que ya estaban
 * en una venta guardada son cada uno el suyo, aunque se repita el producto.
 */
export const claveDe = (item: Buscado) =>
  item.guardado?.id ?? `${item.productoId}|${item.presentacionId}`;

const esLoMismo = (a: Buscado, b: Buscado) =>
  a.productoId === b.productoId && a.presentacionId === b.presentacionId;

/** El renglón de un producto en el ticket: ese mismo o, si no, el primero de su forma. */
export const renglonDe = (ticket: RenglonDelTicket[], item: Buscado) =>
  ticket.find((r) => claveDe(r) === claveDe(item)) ?? ticket.find((r) => esLoMismo(r, item));

/** Cuántas van en el ticket de esa forma: la burbuja del catálogo. */
export const cuantasVan = (ticket: RenglonDelTicket[], item: Buscado) =>
  ticket.filter((r) => esLoMismo(r, item)).reduce((suma, r) => suma + r.cantidad, 0);

export function sumarAlTicket(
  ticket: RenglonDelTicket[],
  item: ItemDelCatalogo,
): RenglonDelTicket[] {
  const previo = renglonDe(ticket, item);
  if (!previo) return [...ticket, { ...item, cantidad: 1 }];
  return cambiarCantidad(ticket, claveDe(previo), 1);
}

/** Suma o resta uno; si queda en cero, el renglón sale del ticket. */
export function cambiarCantidad(
  ticket: RenglonDelTicket[],
  clave: string,
  cambio: 1 | -1,
): RenglonDelTicket[] {
  return ticket
    .map((r) => (claveDe(r) === clave ? { ...r, cantidad: r.cantidad + cambio } : r))
    .filter((r) => r.cantidad > 0);
}

export function sacarDelTicket(ticket: RenglonDelTicket[], clave: string): RenglonDelTicket[] {
  return ticket.filter((r) => claveDe(r) !== clave);
}

/** Lo pesado entra con sus gramos; si ya estaba, se cambia el peso. */
export function pesarEnElTicket(
  ticket: RenglonDelTicket[],
  item: ItemDelCatalogo,
  gramos: number,
): RenglonDelTicket[] {
  const previo = renglonDe(ticket, item);
  if (!previo) return [...ticket, { ...item, cantidad: 1, gramos }];
  return ticket.map((r) => (r === previo ? { ...r, gramos } : r));
}

const sinTocar = (r: RenglonDelTicket) =>
  r.cantidad === r.guardado?.cantidad &&
  r.gramos === r.guardado.gramos &&
  r.precioEspecial === r.guardado.precioEspecial;

const loGuardado = (r: RenglonDelTicket) =>
  r.guardado && {
    subtotalCentavos: sinTocar(r) ? r.guardado.subtotalCentavos : null,
    deLaCategoria: r.guardado.deLaCategoria,
  };

/** La cuenta del ticket, con la docena variada y lo pesado a su precio. */
export const cuentaDeTicket = (ticket: RenglonDelTicket[], paquetes: Paquetes): Cuenta =>
  cuentaDelTicket(
    ticket.map((r) => ({
      clave: claveDe(r),
      categoriaId: r.categoriaId ?? '',
      cantidad: r.cantidad,
      precioCentavos: r.precioEspecial ?? r.precioCentavos,
      unidades: r.unidades ?? null,
      gramos: r.gramos ?? null,
      gramosDeLaForma: r.gramosDeLaForma ?? null,
      compartido: (r.compartido ?? false) && r.precioEspecial === undefined,
      guardado: loGuardado(r),
    })),
    paquetes,
  );

/** El precio a mano de un renglón, en centavos; sin precio, vuelve al del menú (pedido 102). */
export function cambiarPrecio(
  ticket: RenglonDelTicket[],
  clave: string,
  centavos: number | undefined,
): RenglonDelTicket[] {
  return ticket.map((r) => {
    if (claveDe(r) !== clave) return r;
    const sinPrecio = { ...r };
    delete sinPrecio.precioEspecial;
    return centavos ? { ...sinPrecio, precioEspecial: centavos } : sinPrecio;
  });
}

type CuentaParaElRenglon = {
  renglones: { clave: string; subtotalCentavos: number }[];
  variadas: { categoriaId: string }[];
};

/**
 * Lo que sale un renglón en la cuenta; null si entra en la docena variada de su categoría, que
 * se cobra junta (lo pesado y lo de precio a mano no entran).
 */
export function subtotalDelRenglon(
  r: RenglonDelTicket,
  cuenta: CuentaParaElRenglon,
): number | null {
  const enLaVariada =
    !!r.compartido &&
    !!r.unidades &&
    !r.gramos &&
    r.precioEspecial === undefined &&
    cuenta.variadas.some((v) => v.categoriaId === r.categoriaId);
  if (enLaVariada) return null;
  return cuenta.renglones.find((x) => x.clave === claveDe(r))?.subtotalCentavos ?? 0;
}
