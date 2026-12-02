import { sumarDias } from '../reportes/periodos';
import type { Cliente } from '../supabase/cliente';

type VentaParaAvisar = {
  total_centavos: number;
  descuento_centavos: number;
  editada: boolean;
  motivo_edicion?: string | null;
};

const esGrande = (v: VentaParaAvisar) =>
  v.descuento_centavos > 0 &&
  v.descuento_centavos * 10 >= (v.total_centavos + v.descuento_centavos) * 3;

/** Lo que el detalle del aviso cuenta: cuánto se descontó de más y por qué se editó. */
export function resumenDeVentas(ventas: VentaParaAvisar[]) {
  return {
    descontadoCentavos: ventas.filter(esGrande).reduce((a, v) => a + v.descuento_centavos, 0),
    motivos: ventas.filter((v) => v.editada && v.motivo_edicion).map((v) => v.motivo_edicion!),
  };
}

/** Un descuento es grande desde el 30 % de lo que sumaba la venta (pedido 102). */
export function contarAvisosDeVentas(ventas: VentaParaAvisar[]) {
  const grande = esGrande;
  return {
    descuentosGrandes: ventas.filter(grande).length,
    editadasHoy: ventas.filter((v) => v.editada).length,
  };
}

// "Hoy" es el día en Argentina (UTC-3): de las 03:00 UTC de hoy a las de mañana.
export async function ventasParaAvisar(cliente: Cliente, hoy: string) {
  const { data, error } = await cliente
    .from('ventas')
    .select('total_centavos, descuento_centavos, editada, motivo_edicion')
    .eq('anulado', false)
    .or('descuento_centavos.gt.0,editada.eq.true')
    .gte('fecha', `${hoy}T03:00:00Z`)
    .lt('fecha', `${sumarDias(hoy, 1)}T03:00:00Z`);
  if (error) throw new Error(error.message);
  // Los tipos generados no tienen todavía las columnas del descuento (pedido 102).
  const ventas = (data ?? []) as unknown as VentaParaAvisar[];
  return { ...contarAvisosDeVentas(ventas), resumen: resumenDeVentas(ventas) };
}
