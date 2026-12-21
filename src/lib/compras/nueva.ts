import { mesDeLaUrl } from '../gastos/meses';
import { centavosDeMonto, montoParaEditar } from '../gastos/plata';
import { contenidoDeTexto, contenidoParaEditar } from '../materia-prima/esquemas';
import { formatearPesos } from '../plata';
import { enlaceDeLaCompra } from './destino';
import type { DatosDeCompras } from './esquemas';
import type { FormaParaComprar } from './formas';
import {
  formasDelProveedor,
  inicialDeLaCompra,
  precioPropuesto,
  totalDeLaCompra,
} from './pantalla';

// Compras vuelve a ser una sección (Santiago, 2026-11-30, pedido 199).

type CompraNueva = DatosDeCompras['compras'][number];

/** Lo que trae el enlace: el proveedor (desde su ficha) y el artículo (desde Materia prima). */
export type Elegidos = { proveedorId?: string | undefined; formaId?: string | undefined };

/**
 * Un proveedor más en la compra: de hoy, con lo que trae el enlace. El pago arranca sin elegir:
 * que quede pagada o por pagar lo decide quien carga.
 */
export function compraNueva(
  hoy: string,
  formas: FormaParaComprar[],
  clave: string,
  elegidos: Elegidos = {},
): CompraNueva {
  const proveedorId = elegidos.proveedorId ?? '';
  const forma = formasDelProveedor(formas, proveedorId).find((f) => f.id === elegidos.formaId);
  const renglones = forma
    ? [{ formaId: forma.id, cantidad: '', precio: precioPropuesto(forma) }]
    : [];
  const sinElegir = { pago: '' as CompraNueva['pago'], credito: '' };
  return { ...inicialDeLaCompra(hoy, null, formas), proveedorId, renglones, clave, ...sinElegir };
}

type ParaSumar = { renglones: { cantidad: string; precio: string }[]; otrosCargos: string };

const totalDeUna = (compra: ParaSumar) =>
  totalDeLaCompra(
    compra.renglones.map((r) => ({
      cantidad: contenidoDeTexto(r.cantidad) ?? 0,
      precioCentavos: centavosDeMonto(r.precio) ?? 0,
    })),
    centavosDeMonto(compra.otrosCargos) ?? 0,
  );

/** Lo que suman todas las compras de la carga, mientras se escribe: la base lo calcula igual. */
export const totalDeLasCompras = (compras: ParaSumar[]) =>
  compras.reduce((suma, compra) => suma + totalDeUna(compra), 0);

/** Con una compra, a su ficha (ahí se le manda el pedido); con varias, a la lista. */
export const adondeIrAlCargar = (ids: string[]) =>
  ids.length === 1 ? enlaceDeLaCompra(ids[0]!) : '/admin/compras';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type FiltrosDeLaLista = { mes: string; proveedorId: string | null };

/** El mes (no el futuro) y el proveedor de la URL; lo que no vale, no filtra. */
export function filtrosDeCompras(
  parametros: { mes?: string | undefined; proveedor?: string | undefined },
  hoy: string,
): FiltrosDeLaLista {
  const proveedor = parametros.proveedor ?? '';
  return {
    mes: mesDeLaUrl(parametros.mes, hoy),
    proveedorId: UUID.test(proveedor) ? proveedor : null,
  };
}

/** El enlace de la lista: el mes de hoy y todos los proveedores no hace falta escribirlos. */
export function enlaceDeCompras(filtros: FiltrosDeLaLista, hoy: string): string {
  const parametros = new URLSearchParams();
  if (filtros.mes !== hoy.slice(0, 7)) parametros.set('mes', filtros.mes);
  if (filtros.proveedorId) parametros.set('proveedor', filtros.proveedorId);
  const texto = parametros.toString();
  return texto ? `/admin/compras?${texto}` : '/admin/compras';
}

type Anterior = {
  proveedorId: string;
  renglones: { formaId: string; cantidad: number; cantidadPedida: number | null }[];
};

/**
 * Volver a pedir (Santiago, 2026-11-30, pedido 203): el mismo proveedor y lo que se le pidió, al
 * precio de hoy. Lo que ese proveedor ya no vende, o no se pidió, no se repite.
 */
export function compraRepetida(
  hoy: string,
  formas: FormaParaComprar[],
  clave: string,
  anterior: Anterior,
): CompraNueva {
  const suyas = formasDelProveedor(formas, anterior.proveedorId);
  const renglones = anterior.renglones.flatMap((r) => {
    const forma = suyas.find((f) => f.id === r.formaId);
    const pedida = r.cantidadPedida ?? r.cantidad;
    if (!forma || pedida <= 0) return [];
    return [
      { formaId: forma.id, cantidad: contenidoParaEditar(pedida), precio: precioPropuesto(forma) },
    ];
  });
  return { ...compraNueva(hoy, formas, clave, { proveedorId: anterior.proveedorId }), renglones };
}

/** Lo que hay a favor con un proveedor, por sus notas de crédito (pedido 241). */
export type ATuFavor = { proveedorId: string; proveedor: string; centavos: number };

/** El saldo a favor del proveedor elegido; sin elegir o sin saldo, cero. */
export const saldoAFavorDe = (saldos: ATuFavor[], proveedorId: string) =>
  saldos.find((s) => s.proveedorId === proveedorId)?.centavos ?? 0;

/** Se avisa al pedirle, para no olvidarlo (pedidos 203 y 241). */
export function textoDelSaldoAFavor(centavos: number): string | null {
  if (centavos <= 0) return null;
  return `Tenés ${formatearPesos(centavos)} a favor con este proveedor por notas de crédito. Si ya la pagaste, abajo podés usarlo.`;
}

/** Usar todo: el saldo, sin pasar de lo que suma esta compra. */
export const creditoParaUsar = (compra: ParaSumar, saldoCentavos: number) =>
  montoParaEditar(Math.min(saldoCentavos, totalDeUna(compra)));
