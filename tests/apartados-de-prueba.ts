import type { RolDePrueba } from './cuentas';
import { clienteSecretoDePruebas } from './clientes';
import { idDeCuentaDePrueba } from './consultas-de-prueba';
import { asegurarLocalB, idDelLocalPrincipal } from './locales';
import type { ParaVender } from './ventas-de-prueba';

type Medio = 'efectivo' | 'credito' | 'debito' | 'qr' | 'transferencia' | 'fuera_de_caja';

/**
 * Un renglón de un producto, o de facturas surtidas: esas no tienen producto, solo la forma de
 * venta de su categoría (pedido 103).
 */
type Renglon = {
  producto: ParaVender | { surtida: { presentacionId: string; texto: string } };
  cantidad: number;
  precioCentavos: number;
  precioCambiado?: boolean;
};

/** Una venta con todo lo que leen los reportes de los seis apartados. */
export type VentaCompleta = {
  fecha: string;
  /** El instante del cobro, en UTC; sin él, sin hora. */
  cerradaEn?: string | null;
  turno?: 1 | 2;
  renglones: Renglon[];
  /** Los pagos; sin ellos, uno solo en efectivo por el total. */
  pagos?: { medio: Medio; centavos: number }[];
  cobro?: RolDePrueba | null;
  descuentoCentavos?: number;
  motivoDescuento?: string;
  motivoPrecio?: string;
  anulada?: { por: RolDePrueba; motivo: string };
  editada?: { por: RolDePrueba; motivo: string };
  estado?: 'cerrada' | 'cancelada';
  otroLocal?: boolean;
};

const subtotalDe = (r: Renglon) => Math.round(r.cantidad * r.precioCentavos);
export const totalDe = (v: VentaCompleta) =>
  v.renglones.reduce((s, r) => s + subtotalDe(r), 0) - (v.descuentoCentavos ?? 0);

const idDe = (rol: RolDePrueba | null | undefined) => (rol ? idDeCuentaDePrueba(rol) : null);

async function anulacionYEdicion(v: VentaCompleta) {
  return {
    anulado: Boolean(v.anulada),
    motivo_anulacion: v.anulada?.motivo ?? null,
    anulado_por: await idDe(v.anulada?.por),
    fecha_anulacion: v.anulada ? new Date().toISOString() : null,
    editada: Boolean(v.editada),
    motivo_edicion: v.editada?.motivo ?? null,
    editada_por: await idDe(v.editada?.por),
    fecha_edicion: v.editada ? new Date().toISOString() : null,
  };
}

async function filaDe(v: VentaCompleta, local: string) {
  return {
    local_id: local,
    origen: 'mostrador' as const,
    fecha: v.fecha,
    cerrada_en: v.cerradaEn ?? null,
    turno: v.turno ?? 2,
    estado: v.estado ?? 'cerrada',
    total_centavos: totalDe(v),
    descuento_centavos: v.descuentoCentavos ?? 0,
    motivo_descuento: v.motivoDescuento ?? null,
    motivo_precio: v.motivoPrecio ?? null,
    creado_por: v.cobro === undefined ? await idDe('caja') : await idDe(v.cobro),
    ...(await anulacionYEdicion(v)),
  };
}

const comprobar = (error: { message: string } | null, que: string) => {
  if (error) throw new Error(`No pude sembrar ${que}: ${error.message}`);
};

async function ponerHijos(v: VentaCompleta, local: string, venta: string) {
  const secreto = clienteSecretoDePruebas();
  const renglones = renglonesDe(v, local, venta);
  comprobar((await secreto.from('renglones_de_venta').insert(renglones)).error, 'los renglones');
  const pagos = (v.pagos ?? [{ medio: 'efectivo', centavos: totalDe(v) }]).map((p) => ({
    local_id: local,
    venta_id: venta,
    medio: p.medio,
    monto_centavos: p.centavos,
  }));
  if (pagos.length) comprobar((await secreto.from('pagos_de_venta').insert(pagos)).error, 'pagos');
}

const queVende = (r: Renglon) =>
  'surtida' in r.producto
    ? {
        producto_id: null,
        presentacion_id: r.producto.surtida.presentacionId,
        descripcion: r.producto.surtida.texto,
        surtida: true,
      }
    : {
        producto_id: r.producto.productoId,
        presentacion_id: r.producto.presentacionId,
        descripcion: r.producto.texto,
        surtida: false,
      };

function renglonesDe(v: VentaCompleta, local: string, venta: string) {
  return v.renglones.map((r) => ({
    local_id: local,
    venta_id: venta,
    ...queVende(r),
    cantidad: r.cantidad,
    precio_unitario_centavos: r.precioCentavos,
    subtotal_centavos: subtotalDe(r),
    precio_cambiado: r.precioCambiado ?? false,
  }));
}

/** Le pone al producto la fecha en que se creó: los reportes no listan lo que no existía. */
export async function fecharProducto(id: string, fecha: string): Promise<void> {
  const { error } = await clienteSecretoDePruebas()
    .from('productos')
    .update({ fecha_creacion: `${fecha}T12:00:00Z` })
    .eq('id', id);
  comprobar(error, 'la fecha del producto');
}

/** Escribe la venta sin la función de guardar: los reportes la leen como cualquier otra. */
export async function sembrarVentaCompleta(v: VentaCompleta): Promise<string> {
  const secreto = clienteSecretoDePruebas();
  const local = v.otroLocal ? await asegurarLocalB(secreto) : await idDelLocalPrincipal(secreto);
  const { data, error } = await secreto
    .from('ventas')
    .insert(await filaDe(v, local))
    .select('id')
    .single();
  comprobar(error, 'la venta');
  await ponerHijos(v, local, data!.id);
  return data!.id;
}
