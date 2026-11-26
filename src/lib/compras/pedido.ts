import { contenidoDeTexto, contenidoParaEditar } from '../materia-prima/esquemas';
import { formatearPesos } from '../plata';
import type { FormaParaComprar } from './formas';
import { formasDelProveedor, totalDeLaCompra } from './pantalla';

// Armar y cambiar un pedido (Santiago, 2026-11-26, pedido 124).

type RenglonEscrito = { formaId: string; cantidad: string };

/**
 * Cuanto saldria el pedido con lo que se sabe: el ultimo precio pagado a ese proveedor o, si no
 * hay, el de referencia. Lo que no tiene ninguno se cuenta aparte. No va al proveedor.
 */
export function totalEstimado(
  renglones: RenglonEscrito[],
  formas: FormaParaComprar[],
  proveedorId: string,
): { centavos: number; sinPrecio: number } {
  const suyas = new Map(formasDelProveedor(formas, proveedorId).map((f) => [f.id, f]));
  const elegidos = renglones.flatMap((r) => {
    const forma = suyas.get(r.formaId);
    const cantidad = contenidoDeTexto(r.cantidad);
    if (!forma || cantidad === undefined) return [];
    return [{ cantidad, precio: forma.ultimoPrecioCentavos ?? forma.referenciaCentavos }];
  });
  const conPrecio = elegidos.flatMap(({ cantidad, precio }) =>
    precio === null ? [] : [{ cantidad, precioCentavos: precio }],
  );
  return {
    centavos: totalDeLaCompra(conPrecio, 0),
    sinPrecio: elegidos.length - conPrecio.length,
  };
}

type PedidoACambiar = { renglones: { formaId: string; cantidadPedida: number | null }[] };

/** El formulario del pedido: vacio, o con lo pedido para cambiarlo. */
export function inicialDelPedido(proveedorId: string, pedido: PedidoACambiar | null) {
  const renglones = (pedido?.renglones ?? []).map(({ formaId, cantidadPedida }) => ({
    formaId,
    cantidad: cantidadPedida === null ? '' : contenidoParaEditar(cantidadPedida),
  }));
  return { proveedorId, renglones };
}

export function textoDelEstimado({ centavos, sinPrecio }: { centavos: number; sinPrecio: number }) {
  if (centavos === 0) {
    return sinPrecio === 0 ? null : 'No hay precios cargados para estimar el total';
  }
  const total = `Total estimado: ${formatearPesos(centavos)}`;
  if (sinPrecio === 0) return total;
  return `${total}, sin contar ${sinPrecio} ${sinPrecio === 1 ? 'artículo' : 'artículos'} sin precio`;
}
