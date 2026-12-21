import { formatearPesos } from '../plata';
import { pagosDeLaVenta, productosDeLaVenta } from './ventaResumida';

type Hijo = { tabla: string } & Record<string, unknown>;
type Renglon = Parameters<typeof productosDeLaVenta>[0];
type Pago = Parameters<typeof pagosDeLaVenta>[0];

const num = (valor: unknown) => Number(valor ?? 0);
const deLaTabla = (hijos: Hijo[], tabla: string) => hijos.filter((h) => h.tabla === tabla);
const pesos = (h: Hijo) => formatearPesos(num(h.monto_centavos));
const unidos = (textos: string[]) => (textos.length > 0 ? textos.join(', ') : undefined);

const tipoDe = (h: Hijo, nombres: Map<string, string>) =>
  `${nombres.get(String(h.canal_id)) ?? 'Tipo de venta'} ${formatearPesos(num(h.total_centavos))}`;

const MAXIMO_EN_LA_LISTA = 3;

/** Lo que trajo una compra: «2 × Harina · Bolsa de 25 kg». */
const loQueTrajo = (h: Hijo, nombres: Map<string, string>) =>
  `${String(num(h.cantidad)).replace('.', ',')} × ${nombres.get(String(h.forma_de_compra_id)) ?? 'Insumo'}`;

const resumidos = (textos: string[]) => {
  const mas = textos.length - MAXIMO_EN_LA_LISTA;
  return `${textos.slice(0, MAXIMO_EN_LA_LISTA).join(', ')}${mas > 0 ? ` y ${mas} más` : ''}`;
};

function deLaCompra(hijos: Hijo[], nombres: Map<string, string>) {
  const trajo = deLaTabla(hijos, 'renglones_de_compra').map((h) => loQueTrajo(h, nombres));
  return { trajo: resumidos(trajo), trajo_todo: unidos(trajo) };
}

/**
 * Lo que se cargó junto con una venta, una compra o un cierre, contado en una línea por cosa: así el
 * movimiento es una sola tarjeta y no una por renglón, pago, retiro o tipo de venta.
 */
export function resumenDeHijos(
  contexto: { hijos?: unknown } | null | undefined,
  nombres: Map<string, string>,
): Record<string, string> {
  const hijos = (contexto?.hijos ?? []) as Hijo[];
  const de = (tabla: string) => deLaTabla(hijos, tabla);
  const resumen = {
    ...deLaCompra(hijos, nombres),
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
