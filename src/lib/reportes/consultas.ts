import { controlesPorCierre } from '../caja/controles';
import { controlesDelRango } from '../caja/consultasDeTurnos';
import type { Cliente } from '../supabase/cliente';
import { todas } from '../supabase/todas';
import { cierreDelReporte, type CierreDelReporte, type CierreLeido } from './caja';
import type { GananciaLeida } from './ganancia';
import type { GastoDelDia } from './gastos';
import type { MedioLeido } from './medios';
import type { MomentoLeido } from './momentos';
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
  | 'reporte_gastos_por_proveedor'
  | 'reporte_productos_sin_ventas';

const reporte = <T>(cliente: Cliente, funcion: Reporte, p: Periodo) =>
  todas<T>((desde, hasta) => cliente.rpc(funcion, p).range(desde, hasta), 'el reporte');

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
export const gastosPorProveedor = (cliente: Cliente, p: Periodo) =>
  reporte<ProveedorLeido>(cliente, 'reporte_gastos_por_proveedor', p);
export const productosSinVentas = (cliente: Cliente, p: Periodo) =>
  reporte<SinVentasLeido>(cliente, 'reporte_productos_sin_ventas', p);

/** Los cierres sin anular del periodo, contra las ventas de cada dia. La base deja leer todos solo al admin. */
export async function cierresDelPeriodo(cliente: Cliente, p: Periodo): Promise<CierreDelReporte[]> {
  const [cierres, controles] = await Promise.all([
    todas<CierreLeido>(
      (primera, ultima) => cliente.rpc('cierres_con_resultado', p).range(primera, ultima),
      'los cierres',
    ),
    controlesDelRango(cliente, p.desde, p.hasta),
  ]);
  const grupos = controlesPorCierre(controles, cierres[0]?.tolerancia_centavos ?? 0);
  return cierres.filter((c) => !c.anulado).map((c) => cierreDelReporte(c, grupos.get(c.id)));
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
