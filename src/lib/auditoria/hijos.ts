import { formatearPesos } from '../plata';
import { pagosDeLaVenta, productosDeLaVenta } from './ventaResumida';

type Hijo = { tabla: string } & Record<string, unknown>;
type Renglon = Parameters<typeof productosDeLaVenta>[0];
type Pago = Parameters<typeof pagosDeLaVenta>[0];

const num = (valor: unknown) => Number(valor ?? 0);
const deLaTabla = (hijos: Hijo[], tabla: string) => hijos.filter((h) => h.tabla === tabla);
const pesos = (h: Hijo) => formatearPesos(num(h.monto_centavos));
const unidos = (textos: string[]) => (textos.length > 0 ? textos.join(', ') : undefined);

/**
 * Lo que se cargó junto con una venta o con un cierre, contado en una línea por cosa: así el
 * movimiento es una sola tarjeta y no una por renglón, pago, retiro o tipo de venta.
 */
const tipoDe = (h: Hijo, nombres: Map<string, string>) =>
  `${nombres.get(String(h.canal_id)) ?? 'Tipo de venta'} ${formatearPesos(num(h.total_centavos))}`;

export function resumenDeHijos(
  contexto: { hijos?: unknown } | null | undefined,
  nombres: Map<string, string>,
): Record<string, string> {
  const hijos = (contexto?.hijos ?? []) as Hijo[];
  const de = (tabla: string) => deLaTabla(hijos, tabla);
  const resumen = {
    productos: productosDeLaVenta(de('renglones_de_venta') as unknown as Renglon),
    pagos: pagosDeLaVenta(de('pagos_de_venta') as unknown as Pago),
    tipos: unidos(de('controles_de_cierre').map((h) => tipoDe(h, nombres))),
    retiros: unidos(de('retiros_de_caja').map((h) => `${pesos(h)} (${h.quien})`)),
    ingresos: unidos(de('ingresos_de_caja').map((h) => `${pesos(h)} (${h.detalle})`)),
    gastos: unidos(de('gastos').map((h) => `${pesos(h)} ${h.descripcion ?? ''}`.trim())),
  };
  return Object.fromEntries(
    Object.entries(resumen).filter((par): par is [string, string] => Boolean(par[1])),
  );
}
