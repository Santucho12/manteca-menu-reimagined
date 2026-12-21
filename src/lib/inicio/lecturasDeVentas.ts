import { sumarDias, type Periodo } from '../reportes/periodos';
import type { Cliente } from '../supabase/cliente';
import { catalogoParaVender } from '../vender/consultas';
import { horaDeVenta } from '../ventas/pantalla';
import {
  DIAS_DEL_PROMEDIO,
  fueraDeLoNormal,
  ticketPromedio,
  type FueraDeLoNormal,
  type VentaDeHoy,
} from './fueraDeLoNormal';
import {
  preciosBajados,
  preciosDelMenu,
  type PrecioBajado,
  type RenglonConPrecioCambiado,
} from './preciosBajados';

type VentaConCambiados = {
  id: string;
  motivo_precio: string | null;
  renglones: {
    producto_id: string | null;
    presentacion_id: string | null;
    descripcion: string;
    precio_unitario_centavos: number;
    precio_menu_centavos: number | null;
  }[];
};

const cambiadosDe = (venta: VentaConCambiados): RenglonConPrecioCambiado[] =>
  venta.renglones.map((r) => ({
    ventaId: venta.id,
    productoId: r.producto_id,
    presentacionId: r.presentacion_id,
    descripcion: r.descripcion,
    precioCentavos: r.precio_unitario_centavos,
    menuCentavos: r.precio_menu_centavos,
    motivo: venta.motivo_precio,
  }));

/**
 * Los renglones de las ventas de hoy, sin anular, cobrados con el precio cambiado a mano. Se parte
 * de las ventas del día, que tienen índice: partiendo de los renglones, la base repasaba todas las
 * ventas de la historia en cada pantalla del panel (pedido 234).
 */
async function conPrecioCambiado(cliente: Cliente, hoy: string) {
  const { data, error } = await cliente
    .from('ventas')
    .select(
      'id, motivo_precio, renglones:renglones_de_venta!inner(producto_id, presentacion_id, descripcion, precio_unitario_centavos, precio_menu_centavos)',
    )
    .eq('fecha', hoy)
    .eq('anulado', false)
    .eq('renglones.precio_cambiado', true);
  if (error) throw new Error(`No pudimos leer los precios cambiados: ${error.message}`);
  return data.flatMap(cambiadosDe);
}

/** Lo cobrado hoy por debajo del menú; el menú se lee solo si hubo precios cambiados. */
export async function leerPreciosBajados(cliente: Cliente, hoy: string): Promise<PrecioBajado[]> {
  const renglones = await conPrecioCambiado(cliente, hoy);
  if (renglones.length === 0) return [];
  return preciosBajados(renglones, preciosDelMenu(await catalogoParaVender(cliente)));
}

type VentaLeida = { id: string; total_centavos: number; fecha: string; cerrada_en: string | null };

// Las más grandes de hoy alcanzan: el aviso es para unas pocas.
const MAYORES = 20;

async function mayoresDeHoy(cliente: Cliente, hoy: string): Promise<VentaDeHoy[]> {
  const { data, error } = await cliente
    .from('ventas')
    .select('id, total_centavos, fecha, cerrada_en')
    .eq('anulado', false)
    .eq('estado', 'cerrada')
    .eq('fecha', hoy)
    .order('total_centavos', { ascending: false })
    .limit(MAYORES);
  if (error) throw new Error(`No pudimos leer las ventas de hoy: ${error.message}`);
  return ((data ?? []) as unknown as VentaLeida[]).map((v) => ({
    id: v.id,
    totalCentavos: v.total_centavos,
    hora: horaDeVenta(v.fecha, v.cerrada_en),
  }));
}

// Los totales de Ventas y no el reporte por día: suman lo mismo y los lee también el encargado,
// que no entra a Reportes (pedido 231).
async function promedioDelPeriodo(cliente: Cliente, periodo: Periodo): Promise<number | null> {
  const { data, error } = await cliente.rpc('ventas_totales', periodo);
  if (error) throw new Error(`No pudimos leer el ticket promedio: ${error.message}`);
  return ticketPromedio(
    data.map((fila) => ({ monto_centavos: fila.cobrado_centavos, ventas: fila.cobradas })),
  );
}

/** Las ventas de hoy fuera de lo normal, con el ticket promedio de los 30 días anteriores. */
export async function leerFueraDeLoNormal(cliente: Cliente, hoy: string): Promise<FueraDeLoNormal> {
  const periodo = { desde: sumarDias(hoy, -DIAS_DEL_PROMEDIO), hasta: sumarDias(hoy, -1) };
  const [promedioCentavos, deHoy] = await Promise.all([
    promedioDelPeriodo(cliente, periodo),
    mayoresDeHoy(cliente, hoy),
  ]);
  return { ventas: fueraDeLoNormal(deHoy, promedioCentavos), promedioCentavos };
}

export type AvisosNuevosDeVentas = {
  preciosBajados: PrecioBajado[];
  fueraDeLoNormal: FueraDeLoNormal;
};

/** Los dos avisos de ventas del pedido 104, juntos: los leen Inicio y el menú lateral. */
export async function avisosNuevosDeVentas(
  cliente: Cliente,
  hoy: string,
): Promise<AvisosNuevosDeVentas> {
  const [bajados, fuera] = await Promise.all([
    leerPreciosBajados(cliente, hoy),
    leerFueraDeLoNormal(cliente, hoy),
  ]);
  return { preciosBajados: bajados, fueraDeLoNormal: fuera };
}
