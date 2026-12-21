import { z } from 'zod';
import { puedeEntrar, type EstadoDeAcceso } from '../acceso/estados';
import { MEDIOS, type Medio, type MedioDeVenta } from '../caja/resultado';
import { montoParaEditar } from '../gastos/plata';
import type { EleccionDeCobro } from '../vender/cobro';
import type { DescuentoGuardado } from '../vender/descuento';
import { esquemaVentaDelMostrador, ventaDelMostradorParaLaBase } from '../vender/esquemas';

const MOTIVO = 'Escribí el motivo del cambio.';

/** Editar una venta (pedido 102): lo mismo que se cobra en el mostrador, más la venta y el motivo. */
export const esquemaEdicionDeVenta = esquemaVentaDelMostrador.omit({ clave: true }).extend({
  id: z.uuid(),
  motivo: z.string().trim().min(3, MOTIVO).max(300, 'Usá hasta 300 caracteres.'),
});

export type EdicionDeVenta = z.infer<typeof esquemaEdicionDeVenta>;

/** Lo que recibe ventas_editar: la venta, los datos como el mostrador y el motivo. */
export function edicionParaLaBase({ id, motivo, ...edicion }: EdicionDeVenta) {
  const datos = ventaDelMostradorParaLaBase(edicion);
  return { la_venta: id, datos, el_motivo: motivo };
}

const MENSAJES: Record<string, string> = {
  '42501': 'No tenés permiso para editar ventas.',
  PV302: 'Sumá al menos un producto.',
  PV304: 'Un producto de la venta ya no se vende. Revisala antes de guardar.',
  PV305: 'Esta venta está anulada y ya no se puede cambiar.',
  PV310: 'Cambió un precio del menú. Revisá la venta antes de guardar.',
  PV311: 'Los pagos no suman el total. Revisá cómo se cobra.',
  PV313: 'La cantidad es un número entero, desde 1.',
  PV316: 'Ese tipo de venta ya no está disponible. Elegí otro.',
  PV317: 'Esta venta vino de Fudo, antes de dejarlo: no se edita.',
  PV318: 'Pasó más de una hora desde que se cobró: pedile al encargado o al admin que la edite.',
  PV319: MOTIVO,
  PV320: 'El descuento no es válido: revisá el número y el motivo.',
  PV323: 'El precio a mano no es válido: revisalo.',
  PV326: 'Esta venta ya se corrigió desde que la abriste. Volvé a abrirla para ver cómo quedó.',
};

/** Lo que se le dice a quien edita cuando la base no deja guardar. */
export const mensajeDeEdicion = (codigo: string | undefined) =>
  MENSAJES[codigo ?? ''] ?? 'No pudimos guardar los cambios. Probá de nuevo.';

type PagoGuardado = { medio: MedioDeVenta; monto_centavos: number };

const medioQueSeOfrece = (medio: MedioDeVenta | undefined): Medio | null =>
  MEDIOS.find((m) => m === medio) ?? null;

/** Cómo viene elegido el cobro al editar: el medio de la venta, o los dos con lo del primero. */
export function eleccionDeLosPagos(pagos: PagoGuardado[]): EleccionDeCobro {
  const [primero, segundo] = pagos;
  return {
    medio: medioQueSeOfrece(primero?.medio),
    dosMedios: !!segundo,
    segundoMedio: medioQueSeOfrece(segundo?.medio),
    primeroEscrito: segundo && primero ? montoParaEditar(primero.monto_centavos) : '',
  };
}

// Una hora (Santiago, 2026-12-18, pedido 231; eran 30 minutos). Lo mismo exige la base.
const MARGEN_DE_CAJA = 60 * 60 * 1000;

type DeLaVenta = { anulado: boolean; origen: string };
type ParaEditar = DeLaVenta & { cerrada_en: string | null };

/** Si quien mira puede editar la venta: el encargado y el admin siempre; Caja, la primera hora. */
export function puedeEditar(venta: ParaEditar, estado: EstadoDeAcceso, ahora: Date): boolean {
  if (venta.anulado || venta.origen === 'fudo') return false;
  if (puedeEntrar(estado, 'encargado')) return true;
  if (estado !== 'caja' || !venta.cerrada_en) return false;
  return ahora.getTime() - new Date(venta.cerrada_en).getTime() <= MARGEN_DE_CAJA;
}

/**
 * Si quien mira puede anular la venta: el encargado y el admin, cualquiera; Caja, una del mostrador
 * de hoy mientras su turno no tenga cierre. Lo decide ventas_anular: esto es para el botón.
 */
export function puedeAnular(
  venta: DeLaVenta & { fecha: string },
  estado: EstadoDeAcceso,
  hoy: string,
  turnoCerrado: boolean,
): boolean {
  if (venta.anulado || venta.origen === 'fudo') return false;
  if (puedeEntrar(estado, 'encargado')) return true;
  const deHoy = venta.origen === 'mostrador' && venta.fecha === hoy;
  return estado === 'caja' && deHoy && !turnoCerrado;
}

/** Adónde lleva Vender al cobrar: a Ventas, con lo cobrado en efectivo para el vuelto. */
export function destinoAlCobrar(efectivoCentavos: number | null, armar: string | null = null) {
  const parametros = new URLSearchParams();
  if (efectivoCentavos) parametros.set('vuelto', String(efectivoCentavos));
  // Con facturas surtidas, la misma ventana trae el armado (pedido 102).
  if (armar) parametros.set('armar', armar);
  const texto = parametros.toString();
  return texto ? `/admin/ventas?${texto}` : '/admin/ventas';
}

/** El efectivo que trae la dirección para la ventana de vuelto, si es un monto entero. */
export function vueltoDeLaDireccion(texto: string | string[] | undefined): number | null {
  const valor = Array.isArray(texto) ? texto[0] : texto;
  return valor && /^\d{1,12}$/.test(valor) ? Number(valor) : null;
}

type ConDescuento = {
  total_centavos: number;
  descuento_centavos: number;
  descuento_porcentaje?: number | null;
  descuento_tipo?: string | null;
  motivo_descuento: string | null;
};

/** El descuento de la venta para corregirla, como se hizo (pedido 239); null si no tuvo. */
export function descuentoDeLaVenta(venta: ConDescuento): DescuentoGuardado | null {
  if (!venta.descuento_centavos) return null;
  const motivo = venta.motivo_descuento ?? '';
  const sumaCentavos = venta.total_centavos + venta.descuento_centavos;
  const enMonto = {
    tipo: 'monto' as const,
    valor: montoParaEditar(venta.descuento_centavos),
    motivo,
  };
  if (venta.descuento_porcentaje) {
    const valor = String(venta.descuento_porcentaje).replace('.', ',');
    const escrito = { tipo: 'porcentaje' as const, valor, motivo };
    return { escrito, siCambiaLaSuma: escrito, sumaCentavos };
  }
  const final = { tipo: 'total' as const, valor: montoParaEditar(venta.total_centavos), motivo };
  const escrito = venta.descuento_tipo === 'total' ? final : enMonto;
  return { escrito, siCambiaLaSuma: enMonto, sumaCentavos };
}
