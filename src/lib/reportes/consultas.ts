import type { Cliente } from '../supabase/cliente';
import { cierreDelReporte, type CierreDelReporte, type CierreLeido } from './caja';
import type { FijosLeidos } from './fijos';
import type { GananciaLeida } from './ganancia';
import type { GastoDelDia } from './gastos';
import type { MedioLeido } from './medios';
import type { MomentoLeido } from './momentos';
import type { NoCobradoLeido } from './noCobrado';
import type { Periodo } from './periodos';
import type { PersonaLeida } from './personas';
import type { ProveedorLeido } from './proveedores';
import { resultadoDelPeriodo } from './resultado';
import type { RenglonDeProducto, VentaDeCategoria, VentaDeTipo, VentaDelDia } from './ventas';

/** Lo que devuelve reporte_productos_sin_ventas. */
export type SinVentasLeido = {
  producto_id: string;
  producto: string;
  categoria: string;
  /** Su categoría vendió surtidas en el período: puede haber salido en una sin saberse. */
  categoria_con_surtidas: boolean;
};

type Respuesta = { data: unknown; error: { message: string } | null };

function leido<T>(respuesta: Respuesta): T[] {
  if (respuesta.error) throw new Error(`No pudimos leer el reporte: ${respuesta.error.message}`);
  return (respuesta.data ?? []) as T[];
}

const POR_TANDA = 1000;

/**
 * Supabase devuelve como mucho 1000 filas por respuesta y corta el resto sin avisar: se pide
 * de a tandas hasta que una venga incompleta. Cada consulta ordena de forma unica, para que
 * las tandas no se pisen.
 */
export async function todas<T>(pedir: (desde: number, hasta: number) => PromiseLike<Respuesta>) {
  const filas: T[] = [];
  for (let desde = 0; ; desde += POR_TANDA) {
    const tanda = leido<T>(await pedir(desde, desde + POR_TANDA - 1));
    filas.push(...tanda);
    if (tanda.length < POR_TANDA) return filas;
  }
}

type Reporte =
  | 'reporte_ventas_por_dia'
  | 'reporte_ventas_por_producto'
  | 'reporte_ventas_por_categoria'
  | 'reporte_ventas_por_tipo'
  | 'reporte_gastos'
  | 'ganancia_por_producto'
  | 'reporte_ventas_por_momento'
  | 'reporte_ventas_por_medio'
  | 'reporte_ventas_por_persona'
  | 'reporte_lo_que_no_se_cobro'
  | 'reporte_gastos_por_proveedor'
  | 'reporte_gastos_fijos'
  | 'reporte_productos_sin_ventas';

const reporte = <T>(cliente: Cliente, funcion: Reporte, p: Periodo) =>
  todas<T>((desde, hasta) => cliente.rpc(funcion, p).range(desde, hasta));

export const ventasPorDia = (cliente: Cliente, p: Periodo) =>
  reporte<VentaDelDia>(cliente, 'reporte_ventas_por_dia', p);
export const ventasPorProducto = (cliente: Cliente, p: Periodo) =>
  reporte<RenglonDeProducto>(cliente, 'reporte_ventas_por_producto', p);
export const ventasPorCategoria = (cliente: Cliente, p: Periodo) =>
  reporte<VentaDeCategoria>(cliente, 'reporte_ventas_por_categoria', p);
export const ventasPorTipo = (cliente: Cliente, p: Periodo) =>
  reporte<VentaDeTipo>(cliente, 'reporte_ventas_por_tipo', p);
export const gananciaPorProducto = (cliente: Cliente, p: Periodo) =>
  reporte<GananciaLeida>(cliente, 'ganancia_por_producto', p);
export const gastosPorDia = (cliente: Cliente, p: Periodo) =>
  reporte<GastoDelDia>(cliente, 'reporte_gastos', p);

export const ventasPorMomento = (cliente: Cliente, p: Periodo) =>
  reporte<MomentoLeido>(cliente, 'reporte_ventas_por_momento', p);
export const ventasPorMedio = (cliente: Cliente, p: Periodo) =>
  reporte<MedioLeido>(cliente, 'reporte_ventas_por_medio', p);
export const ventasPorPersona = (cliente: Cliente, p: Periodo) =>
  reporte<PersonaLeida>(cliente, 'reporte_ventas_por_persona', p);
export const loQueNoSeCobro = (cliente: Cliente, p: Periodo) =>
  reporte<NoCobradoLeido>(cliente, 'reporte_lo_que_no_se_cobro', p);
export const gastosPorProveedor = (cliente: Cliente, p: Periodo) =>
  reporte<ProveedorLeido>(cliente, 'reporte_gastos_por_proveedor', p);
export const productosSinVentas = (cliente: Cliente, p: Periodo) =>
  reporte<SinVentasLeido>(cliente, 'reporte_productos_sin_ventas', p);

/** Fijos y variables del período: la base devuelve siempre una sola fila. */
export async function gastosFijos(cliente: Cliente, p: Periodo): Promise<FijosLeidos> {
  const [fila] = await reporte<FijosLeidos>(cliente, 'reporte_gastos_fijos', p);
  return fila ?? { fijos_centavos: 0, variables_centavos: 0 };
}

/** Los cierres sin anular del periodo, contra las ventas de cada dia. La base deja leer todos solo al admin. */
export async function cierresDelPeriodo(cliente: Cliente, p: Periodo): Promise<CierreDelReporte[]> {
  const { data, error } = await cliente.rpc('cierres_con_resultado', {
    desde: p.desde,
    hasta: p.hasta,
  });
  if (error) throw new Error(`No pudimos leer los cierres: ${error.message}`);
  return (data as unknown as CierreLeido[]).filter((c) => !c.anulado).map(cierreDelReporte);
}

/** Ventas y gastos del periodo con su resultado; vacio si no hay ni una cosa ni la otra. */
export async function datosDelResultado(cliente: Cliente, p: Periodo) {
  const [ventas, gastos] = await Promise.all([ventasPorDia(cliente, p), gastosPorDia(cliente, p)]);
  return {
    ventas,
    gastos,
    resultado: resultadoDelPeriodo(ventas, gastos),
    vacio: ventas.length === 0 && gastos.length === 0,
  };
}
