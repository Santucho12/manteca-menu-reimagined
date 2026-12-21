import { contenidoParaEditar } from '../materia-prima/esquemas';
import type { ATuFavor } from '../compras/nueva';
import { sumarDias } from '../reportes/periodos';

// Las reglas de los avisos de Proveedores en Inicio (Santiago, 2026-11-26, pedido 125).
/** Lo que es novedad: un posible duplicado, un pago raro o un pedido que llego de menos. */
export const DIAS_DE_NOVEDAD = 7;
export const VECES_DE_PAGO_RARO = 4;
export const PAGOS_PARA_COMPARAR = 4;
export const DIAS_DE_LO_HABITUAL = 90;
export const DIAS_SIN_DETALLE = 30;

type DelProveedor = { proveedorId: string; proveedor: string };
export type GastoDeProveedor = DelProveedor & {
  id: string;
  montoCentavos: number;
  fecha: string;
  /** El momento en que se cargó. */
  cargado: string;
  fijo: boolean;
  mercaderia: boolean;
  conDetalle: boolean;
};
export type PagoVencido = DelProveedor & { montoCentavos: number; vencimiento: string };
export type RenglonRecibido = {
  insumo: string;
  comoSeCompra: string;
  pedida: number | null;
  llego: number;
};
export type PedidoRecibido = DelProveedor & {
  compraId: string;
  /** El día en que se recibió: los de novedad se cuentan desde ahí, no desde que se pidió. */
  llego: string;
  /** Ya tiene la nota de crédito por lo que faltó: no hay nada para reclamar. */
  conNota: boolean;
  renglones: RenglonRecibido[];
};
export type DatosDeProveedores = {
  /** Los gastos sin anular con proveedor, con lo que alcance para comparar. */
  gastos: GastoDeProveedor[];
  /** Los proveedores que tienen algo en «Qué le comprás». */
  conQueComprar: string[];
  vencidas: PagoVencido[];
  recibidos: PedidoRecibido[];
  /** Con quién hay saldo a favor por notas de crédito (pedidos 197 y 241). */
  teDeben: ATuFavor[];
};

export type { ATuFavor };
export type PosibleDoble = DelProveedor & {
  id: string;
  montoCentavos: number;
  fecha: string;
  diasEntre: number;
};
export type Deudor = DelProveedor & { montoCentavos: number; dias: number };
export type Faltante = DelProveedor & { compraId: string; faltaron: string[] };
export type PagoRaro = DelProveedor & {
  id: string;
  montoCentavos: number;
  fecha: string;
  habitual: number;
};
export type SinDetalle = DelProveedor & { cuantos: number; ids: string[] };
export type CasosDeProveedores = {
  dobles: PosibleDoble[];
  deudas: Deudor[];
  faltantes: Faltante[];
  raros: PagoRaro[];
  sinDetalle: SinDetalle[];
  teDeben: ATuFavor[];
};

const diasEntre = (desde: string, hasta: string) =>
  Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000);

const desdeHace = (hoy: string, dias: number) => sumarDias(hoy, 1 - dias);

const delProveedor = ({ proveedorId, proveedor }: DelProveedor) => ({ proveedorId, proveedor });

const porFecha = (a: GastoDeProveedor, b: GastoDeProveedor) =>
  a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id);

/**
 * El gasto anterior del mismo proveedor y monto, del mismo dia o del anterior. Dos cargados en el
 * mismo instante son varias facturas pagadas juntas, no un repetido (pedido 243).
 */
function gemeloDe(gasto: GastoDeProveedor, antes: GastoDeProveedor[]) {
  return antes.find(
    (a) =>
      a.proveedorId === gasto.proveedorId &&
      a.montoCentavos === gasto.montoCentavos &&
      a.cargado !== gasto.cargado &&
      diasEntre(a.fecha, gasto.fecha) <= 1,
  );
}

// Los fijos no cuentan: dos pagos iguales de un alquiler pueden ser dos meses.
function dobles(gastos: GastoDeProveedor[], desde: string): PosibleDoble[] {
  const sueltos = gastos.filter((g) => !g.fijo).sort(porFecha);
  return sueltos.flatMap((g, i) => {
    const gemelo = g.fecha < desde ? undefined : gemeloDe(g, sueltos.slice(0, i));
    if (!gemelo) return [];
    const { id, montoCentavos, fecha } = g;
    const entre = diasEntre(gemelo.fecha, fecha);
    return [{ ...delProveedor(g), id, montoCentavos, fecha, diasEntre: entre }];
  });
}

function deudas(vencidas: PagoVencido[], hoy: string): Deudor[] {
  const porProveedor = new Map<string, Deudor>();
  for (const v of vencidas) {
    const previo = porProveedor.get(v.proveedorId);
    porProveedor.set(v.proveedorId, {
      ...delProveedor(v),
      montoCentavos: (previo?.montoCentavos ?? 0) + v.montoCentavos,
      dias: Math.max(previo?.dias ?? 0, diasEntre(v.vencimiento, hoy)),
    });
  }
  return [...porProveedor.values()].sort((a, b) => b.dias - a.dias);
}

const queFalto = (r: RenglonRecibido) =>
  r.pedida !== null && r.llego < r.pedida
    ? [`${contenidoParaEditar(r.pedida - r.llego)} × ${r.insumo} (${r.comoSeCompra})`]
    : [];

function faltantes(recibidos: PedidoRecibido[], desde: string): Faltante[] {
  return recibidos
    .filter((p) => p.llego >= desde && !p.conNota)
    .map((p) => ({
      ...delProveedor(p),
      compraId: p.compraId,
      faltaron: p.renglones.flatMap(queFalto),
    }))
    .filter((p) => p.faltaron.length > 0);
}

function mediana(valores: number[]): number {
  const orden = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[medio]! : Math.round((orden[medio - 1]! + orden[medio]!) / 2);
}

/** Lo que se le suele pagar: la mediana de lo anterior; con pocos pagos, no se sabe. */
function habitualAntesDe(gasto: GastoDeProveedor, gastos: GastoDeProveedor[]): number | null {
  const desde = sumarDias(gasto.fecha, -DIAS_DE_LO_HABITUAL);
  const previos = gastos.filter(
    (g) => g.proveedorId === gasto.proveedorId && g.fecha < gasto.fecha && g.fecha >= desde,
  );
  return previos.length < PAGOS_PARA_COMPARAR ? null : mediana(previos.map((g) => g.montoCentavos));
}

function raros(gastos: GastoDeProveedor[], desde: string): PagoRaro[] {
  return gastos
    .filter((g) => !g.fijo && g.fecha >= desde)
    .flatMap((g) => {
      const habitual = habitualAntesDe(g, gastos);
      if (habitual === null || g.montoCentavos < habitual * VECES_DE_PAGO_RARO) return [];
      const { id, montoCentavos, fecha } = g;
      return [{ ...delProveedor(g), id, montoCentavos, fecha, habitual }];
    });
}

// Solo de quien tiene algo cargado en «Que le compras»: sin eso no hay detalle que cargar.
function sinDetalle({ gastos, conQueComprar }: DatosDeProveedores, desde: string): SinDetalle[] {
  const conUnion = new Set(conQueComprar);
  const faltan = gastos
    .filter((g) => g.mercaderia && !g.conDetalle && g.fecha >= desde && conUnion.has(g.proveedorId))
    .sort(porFecha);
  const ids = [...new Set(faltan.map((g) => g.proveedorId))];
  return ids.map((id) => {
    const suyos = faltan.filter((g) => g.proveedorId === id);
    return { ...delProveedor(suyos[0]!), cuantos: suyos.length, ids: suyos.map((g) => g.id) };
  });
}

/** Todo lo que hay para avisar de Proveedores, a partir de lo leido. */
export function casosDeProveedores(datos: DatosDeProveedores, hoy: string): CasosDeProveedores {
  const novedad = desdeHace(hoy, DIAS_DE_NOVEDAD);
  return {
    dobles: dobles(datos.gastos, novedad),
    deudas: deudas(datos.vencidas, hoy),
    faltantes: faltantes(datos.recibidos, novedad),
    raros: raros(datos.gastos, novedad),
    sinDetalle: sinDetalle(datos, desdeHace(hoy, DIAS_SIN_DETALLE)),
    // Hasta que se usa, sin plazo: es plata a favor.
    teDeben: datos.teDeben,
  };
}
