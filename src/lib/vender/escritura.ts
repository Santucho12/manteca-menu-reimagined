import { exito, fallo, type Resultado } from '../resultado';
import type { Cliente } from '../supabase/cliente';
import {
  ventaDelMostradorParaLaBase,
  type VentaDelMostrador,
  type VentaDescartada,
} from './esquemas';

export const MENSAJES_DEL_MOSTRADOR = {
  sinPermiso: 'No tenés permiso para vender.',
  sinProductos: 'Sumá al menos un producto.',
  productoNoDisponible: 'Un producto de la cuenta ya no se vende. Revisala antes de cobrar.',
  cantidad: 'La cantidad es un número entero, desde 1.',
  tipoDeVenta: 'Ese tipo de venta ya no está disponible. Elegí otro.',
  precioAMano: 'El precio a mano no es válido: revisalo.',
  precio: 'Cambió un precio mientras armabas el ticket. Revisalo antes de cobrar.',
  pagos: 'Los pagos no suman el total. Revisá cómo se cobra.',
  horaDelCierre: 'Es hora del cierre de caja: cargalo o postergalo para seguir vendiendo.',
  cajaCerrada: 'La caja de hoy ya cerró. Mañana se vuelve a vender.',
  nadaParaPostergar: 'No hay ningún cierre para postergar.',
  descuento: 'El descuento no es válido: revisá el número y el motivo.',
  sinMotivoDeDescarte: 'Escribí por qué la descartás.',
  sinDescartar: 'No pudimos descartarla. Probá de nuevo.',
  generico: 'No pudimos guardar la venta. Revisá la conexión y probá de nuevo.',
} as const;

const POR_CODIGO: Record<string, string> = {
  '42501': MENSAJES_DEL_MOSTRADOR.sinPermiso,
  PV302: MENSAJES_DEL_MOSTRADOR.sinProductos,
  PV304: MENSAJES_DEL_MOSTRADOR.productoNoDisponible,
  PV310: MENSAJES_DEL_MOSTRADOR.precio,
  PV313: MENSAJES_DEL_MOSTRADOR.cantidad,
  PV316: MENSAJES_DEL_MOSTRADOR.tipoDeVenta,
  PV323: MENSAJES_DEL_MOSTRADOR.precioAMano,
  PV311: MENSAJES_DEL_MOSTRADOR.pagos,
  PV320: MENSAJES_DEL_MOSTRADOR.descuento,
  PV314: MENSAJES_DEL_MOSTRADOR.horaDelCierre,
  PV315: MENSAJES_DEL_MOSTRADOR.cajaCerrada,
  PC310: MENSAJES_DEL_MOSTRADOR.nadaParaPostergar,
};

/** Los rechazos que abren la ventana del cierre en el mostrador. */
export const esRechazoDeLaTraba = (mensaje: string) =>
  mensaje === MENSAJES_DEL_MOSTRADOR.horaDelCierre ||
  mensaje === MENSAJES_DEL_MOSTRADOR.cajaCerrada;

/** enElEquipo: no llegó a la base y se manda sola; dice por qué quedó (pedidos 102 y 239). */
export type VentaGuardada = {
  id: string;
  totalCentavos: number;
  enElEquipo?: 'sin-conexion' | 'sesion-vencida';
};

/**
 * Guarda la venta del mostrador. La base vuelve a calcular cada precio y el total con el menú, y
 * la misma clave mandada dos veces devuelve la venta que ya estaba.
 */
export async function guardarVentaDelMostrador(
  cliente: Cliente,
  venta: VentaDelMostrador,
): Promise<Resultado<VentaGuardada>> {
  const { data, error } = await cliente.rpc('ventas_guardar_mostrador', {
    datos: ventaDelMostradorParaLaBase(venta),
  });
  if (error) return fallo(POR_CODIGO[error.code ?? ''] ?? MENSAJES_DEL_MOSTRADOR.generico);
  const guardada = data as { id: string; total_centavos: number };
  return exito({ id: guardada.id, totalCentavos: guardada.total_centavos });
}

/** Diez minutos más para cargar el cierre que traba el mostrador; devuelve hasta cuándo. */
export async function postergarCierre(cliente: Cliente): Promise<Resultado<{ hasta: string }>> {
  const { data, error } = await cliente.rpc('caja_postergar_cierre');
  if (error) return fallo(POR_CODIGO[error.code ?? ''] ?? MENSAJES_DEL_MOSTRADOR.generico);
  return exito({ hasta: data });
}

const paraAnotar = (venta: VentaDescartada) => ({
  clave: venta.clave,
  total_centavos: venta.totalCentavos,
  detalle: venta.detalle ?? null,
  cobrada_en: venta.cobradaEn ?? null,
  cobrada_por: venta.cobradaPor ?? null,
});

const POR_QUE_NO_SE_DESCARTA: Record<string, string> = {
  PV319: MENSAJES_DEL_MOSTRADOR.sinMotivoDeDescarte,
  '42501': MENSAJES_DEL_MOSTRADOR.sinPermiso,
};

/** Descarta una venta que quedó en el equipo: no se guarda, pero queda en Auditoría con el motivo. */
export async function descartarVentaSinMandar(
  cliente: Cliente,
  venta: VentaDescartada,
): Promise<Resultado<null>> {
  const { error } = await cliente.rpc('ventas_descartar_sin_mandar', {
    datos: paraAnotar(venta),
    el_motivo: venta.motivo,
  });
  if (!error) return exito(null);
  return fallo(POR_QUE_NO_SE_DESCARTA[error.code] ?? MENSAJES_DEL_MOSTRADOR.sinDescartar);
}
