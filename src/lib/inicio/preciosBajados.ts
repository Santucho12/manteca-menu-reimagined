import { formatearPesos } from '../plata';
import type { Aviso } from './avisos';

/** Un renglón de una venta de hoy cobrado con el precio cambiado a mano. */
export type RenglonConPrecioCambiado = {
  ventaId: string;
  productoId: string | null;
  presentacionId: string | null;
  descripcion: string;
  precioCentavos: number;
  /** El precio que tenía el menú al cobrar, si quedó guardado (pedido 239). */
  menuCentavos?: number | null;
  motivo: string | null;
};

export type PrecioBajado = {
  ventaId: string;
  descripcion: string;
  cobradoCentavos: number;
  menuCentavos: number;
  motivo: string | null;
};

type FormaConPrecio = { productoId: string; presentacionId: string; precioCentavos: number };
type CatalogoConPrecios = { productos: { formas: FormaConPrecio[] }[] }[];

const clave = (productoId: string | null, presentacionId: string | null) =>
  `${productoId}|${presentacionId}`;

/** El precio que tiene hoy el menú para cada producto en cada forma. */
export function preciosDelMenu(catalogo: CatalogoConPrecios): Map<string, number> {
  const formas = catalogo.flatMap((c) => c.productos.flatMap((p) => p.formas));
  return new Map(formas.map((f) => [clave(f.productoId, f.presentacionId), f.precioCentavos]));
}

/**
 * Lo cobrado por debajo del precio del menú (Santiago, 2026-11-21, pedido 104): el que tenía al
 * cobrar o, si no quedó guardado, el de hoy.
 * Lo cobrado igual o más caro, como Pedidos Ya, no cuenta; lo que ya no está en el menú no se
 * puede comparar.
 */
export function preciosBajados(
  renglones: RenglonConPrecioCambiado[],
  menu: Map<string, number>,
): PrecioBajado[] {
  return renglones.flatMap((r) => {
    const delMenu = r.menuCentavos ?? menu.get(clave(r.productoId, r.presentacionId));
    if (delMenu === undefined || r.precioCentavos >= delMenu) return [];
    const { ventaId, descripcion, motivo } = r;
    return [
      { ventaId, descripcion, cobradoCentavos: r.precioCentavos, menuCentavos: delMenu, motivo },
    ];
  });
}

const MOSTRADOS = 2;

const unoEnTexto = (b: PrecioBajado) =>
  `${b.descripcion}: ${formatearPesos(b.cobradoCentavos)} en vez de ${formatearPesos(b.menuCentavos)}${b.motivo ? ` (${b.motivo})` : ''}`;

function detalleDe(bajados: PrecioBajado[]): string {
  const lista = bajados.slice(0, MOSTRADOS).map(unoEnTexto).join(' · ');
  const resto = bajados.length - MOSTRADOS;
  return resto > 0 ? `${lista} y ${resto} más.` : `${lista}.`;
}

/** El aviso de Para atender: cuántos productos se cobraron hoy por debajo del menú, y por qué. */
export function avisoDePreciosBajados(bajados: PrecioBajado[] = []): Aviso[] {
  const n = bajados.length;
  if (n === 0) return [];
  const unaVenta = new Set(bajados.map((b) => b.ventaId)).size === 1;
  const que = n === 1 ? 'se cobró 1 producto' : `se cobraron ${n} productos`;
  return [
    {
      texto: `Hoy ${que} por debajo del precio del menú.`,
      enlace: unaVenta ? `/admin/ventas/${bajados[0]!.ventaId}` : '/admin/ventas',
      detalle: detalleDe(bajados),
      accion: unaVenta ? 'Ver la venta' : 'Ver ventas',
      seccion: 'ventas',
      cantidad: n,
    },
  ];
}
