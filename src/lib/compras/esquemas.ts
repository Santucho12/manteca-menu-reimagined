import { z } from 'zod';
import { centavosDeMonto } from '../gastos/plata';
import { esFechaValida } from '../gastos/vencimientos';
import { contenidoDeTexto } from '../materia-prima/esquemas';
import { COMO_SE_RESUELVE } from './diferencia';

export const MEDIOS_DE_COMPRA = ['transferencia', 'efectivo', 'tarjeta', 'cheque', 'otro'] as const;

const CANTIDAD = 'Escribí la cantidad, con coma para los decimales: 2 o 1,5.';
const MONTO = 'Escribí el monto en pesos, con coma para los centavos: 32.000 o 1.250,50.';
const fecha = z.string().refine(esFechaValida, 'Elegí una fecha válida.');
const cantidad = z.string().refine((escrito) => contenidoDeTexto(escrito) !== undefined, CANTIDAD);
/** Un precio en 0: escrito a propósito, se marca en la pantalla. */
export const esBonificado = (escrito: string) => /^\$?\s*0+(,0{0,2})?$/.test(escrito.trim());
const esMontoOCero = (escrito: string) =>
  esBonificado(escrito) || centavosDeMonto(escrito) !== undefined;
// Vacio es cero: sin otros cargos, o sin usar saldo a favor.
const montoOCero = z
  .string()
  .refine((escrito) => escrito.trim() === '' || esMontoOCero(escrito), MONTO);
// Un precio olvidado no es una bonificacion: para que cueste $0 hay que escribirlo (pedido 241).
const precio = z
  .string()
  .refine((escrito) => escrito.trim() !== '', {
    message: 'Escribí el precio. Si te lo bonificaron, poné 0.',
    abort: true,
  })
  .refine(esMontoOCero, MONTO);
const centavos = (escrito: string) => centavosDeMonto(escrito) ?? 0;

const renglonRecibido = z.object({
  formaId: z.uuid('Elegí qué compraste.'),
  cantidad,
  precio,
});

const PRECIO_DISTINTO = 'Ya está arriba a otro precio: poné el mismo o dejalo en un solo renglón.';

/** El mismo artículo dos veces va a un solo renglón (pedido 204): tiene que ir al mismo precio. */
function mismoPrecioSiSeRepite(
  renglones: { formaId: string; precio: string }[],
  contexto: z.RefinementCtx,
) {
  renglones.forEach((renglon, i) => {
    const primero = renglones.findIndex((otro) => otro.formaId === renglon.formaId);
    if (primero === i || centavos(renglones[primero]!.precio) === centavos(renglon.precio)) return;
    contexto.addIssue({ code: 'custom', path: [i, 'precio'], message: PRECIO_DISTINTO });
  });
}

const renglonesRecibidos = z
  .array(renglonRecibido)
  .min(1, 'Agregá al menos un artículo.')
  .superRefine(mismoPrecioSiSeRepite);

const camposDeCompra = {
  compraId: z.union([z.literal(''), z.uuid()]),
  proveedorId: z.uuid('Elegí el proveedor.'),
  fecha,
  renglones: renglonesRecibidos,
  otrosCargos: montoOCero,
  factura: z.string().trim().max(60, 'Usá hasta 60 caracteres.'),
  pago: z.enum(['pagada', 'por_pagar'], 'Elegí si ya la pagaste.'),
  medio: z.enum(MEDIOS_DE_COMPRA, 'Elegí cómo se pagó.'),
  fechaDePago: z.string(),
  vencimiento: z.string(),
};

type ConPago = { pago: 'pagada' | 'por_pagar'; fechaDePago: string; vencimiento: string };

/** Pagada pide el día del pago; por pagar, cuándo vence. */
function controlarElPago(datos: ConPago, contexto: z.RefinementCtx) {
  const falta = datos.pago === 'pagada' ? 'fechaDePago' : 'vencimiento';
  if (!esFechaValida(datos[falta])) {
    contexto.addIssue({ code: 'custom', path: [falta], message: 'Elegí una fecha válida.' });
  }
}

export const esquemaCompra = z.object(camposDeCompra).superRefine(controlarElPago);

// Compras vuelve a ser una sección (pedido 199): cada proveedor, su compra, su clave y su pago.
const compraDeUnProveedor = z
  // El saldo a favor que se usa si ya está pagada (pedido 241).
  .object({ ...camposDeCompra, clave: z.uuid(), credito: montoOCero.optional() })
  .superRefine(controlarElPago);

/** El mismo proveedor dos veces serían dos compras a la par: se avisa en la segunda. */
function sinRepetir(datos: { compras: { proveedorId: string }[] }, contexto: z.RefinementCtx) {
  datos.compras.forEach((compra, i) => {
    if (datos.compras.findIndex((otra) => otra.proveedorId === compra.proveedorId) === i) return;
    const message = 'Ese proveedor ya está en esta compra.';
    contexto.addIssue({ code: 'custom', path: ['compras', i, 'proveedorId'], message });
  });
}

export const esquemaCompras = z
  .object({ compras: z.array(compraDeUnProveedor).min(1, 'Agregá al menos un proveedor.') })
  .superRefine(sinRepetir);

export const esquemaPedido = z.object({
  proveedorId: z.uuid('Elegí el proveedor.'),
  renglones: z
    .array(z.object({ formaId: z.uuid('Elegí qué pedís.'), cantidad }))
    .min(1, 'Agregá al menos un artículo.'),
});

export const esquemaAnularCompra = z.object({
  id: z.uuid(),
  motivo: z.string().trim().min(1, 'Escribí el motivo.').max(300, 'Usá hasta 300 caracteres.'),
  // Sacar lo que vino deja el gasto (pedido 118); si no, se anula todo.
  soloElDetalle: z.boolean().default(false),
});

// Qué pasó con la diferencia entre lo pagado y lo que vino (pedido 190); vacío, nada que elegir.
const esquemaDiferencia = z
  .object({
    como: z.union([z.literal(''), z.enum(COMO_SE_RESUELVE)]),
    vencimiento: z.string(),
  })
  .refine((d) => d.como !== 'por_pagar' || esFechaValida(d.vencimiento), {
    path: ['vencimiento'],
    message: 'Elegí cuándo vence lo que falta pagar.',
  });

export const esquemaDesdeGasto = z.object({
  gastoId: z.uuid(),
  proveedorId: z.uuid('Elegí el proveedor.'),
  renglones: renglonesRecibidos,
  factura: z.string().trim().max(60, 'Usá hasta 60 caracteres.'),
  otrosCargos: montoOCero,
  diferencia: esquemaDiferencia,
});

/** Editar lo que vino de una compra recibida (pedido 190). */
export const esquemaLoQueVino = z.object({
  compraId: z.uuid(),
  renglones: renglonesRecibidos,
  otrosCargos: montoOCero,
  // La factura llega con la mercadería: se anota al editar (pedido 199).
  factura: z.string().trim().max(60, 'Usá hasta 60 caracteres.'),
  diferencia: esquemaDiferencia,
});

export type DatosDeCompra = z.infer<typeof esquemaCompra>;
export type DatosDeCompras = z.infer<typeof esquemaCompras>;
export type DatosDePedido = z.infer<typeof esquemaPedido>;
export type DatosDesdeGasto = z.infer<typeof esquemaDesdeGasto>;
export type DatosDeLoQueVino = z.infer<typeof esquemaLoQueVino>;
type Diferencia = z.infer<typeof esquemaDiferencia>;
type RenglonRecibido = z.infer<typeof renglonRecibido>;

const renglonParaLaBase = (r: RenglonRecibido) => ({
  forma_de_compra_id: r.formaId,
  cantidad: contenidoDeTexto(r.cantidad)!,
  precio_unitario_centavos: centavos(r.precio),
});

// Sin los restos de sumar decimales con coma flotante (0,1 + 0,2).
const sumar = (a: number, b: number) => Math.round((a + b) * 1e6) / 1e6;

/**
 * El mismo artículo dos veces se suma en un renglón (pedido 204): la base guarda uno por artículo, y
 * el segundo pisaba al primero.
 */
function juntarRenglones(renglones: RenglonRecibido[]) {
  const juntos = new Map<string, ReturnType<typeof renglonParaLaBase>>();
  for (const renglon of renglones.map(renglonParaLaBase)) {
    const previo = juntos.get(renglon.forma_de_compra_id);
    const cantidad = previo ? sumar(previo.cantidad, renglon.cantidad) : renglon.cantidad;
    juntos.set(renglon.forma_de_compra_id, { ...(previo ?? renglon), cantidad });
  }
  return [...juntos.values()];
}

type ConSaldo = DatosDeCompra & { credito?: string | undefined };

function pagoParaLaBase(datos: ConSaldo) {
  if (datos.pago === 'por_pagar') return { tipo: 'por_pagar', vencimiento: datos.vencimiento };
  const pago = { tipo: 'pagada', medio: datos.medio, fecha: datos.fechaDePago };
  const credito = centavos(datos.credito ?? '');
  return credito > 0 ? { ...pago, credito_centavos: credito } : pago;
}

/** Lo que recibe compras_recibir: centavos, cantidades leidas y la clave de esta carga. */
export function compraParaLaBase(datos: ConSaldo, clave: string) {
  return {
    compra_id: datos.compraId === '' ? null : datos.compraId,
    proveedor_id: datos.proveedorId,
    fecha: datos.fecha,
    renglones: juntarRenglones(datos.renglones),
    otros_cargos_centavos: centavos(datos.otrosCargos),
    factura: datos.factura.trim(),
    pago: pagoParaLaBase(datos),
    clave,
  };
}

/** Lo que recibe compras_cargar_varias: cada compra con su clave (pedido 199). */
export const comprasParaLaBase = (datos: DatosDeCompras) => ({
  compras: datos.compras.map(({ clave, ...compra }) => compraParaLaBase(compra, clave)),
});

export function pedidoParaLaBase(datos: DatosDePedido, clave: string) {
  return {
    proveedor_id: datos.proveedorId,
    renglones: datos.renglones.map((r) => ({
      forma_de_compra_id: r.formaId,
      cantidad: contenidoDeTexto(r.cantidad)!,
    })),
    clave,
  };
}

/** Sin elegir, nada; la fecha viaja solo si lo que falta queda por pagar. */
function diferenciaParaLaBase({ como, vencimiento }: Diferencia) {
  if (como === '') return {};
  return como === 'por_pagar' ? { como, vencimiento } : { como };
}

export function desdeGastoParaLaBase(datos: DatosDesdeGasto, clave: string) {
  return {
    gasto_id: datos.gastoId,
    proveedor_id: datos.proveedorId,
    renglones: juntarRenglones(datos.renglones),
    otros_cargos_centavos: centavos(datos.otrosCargos),
    factura: datos.factura.trim(),
    diferencia: diferenciaParaLaBase(datos.diferencia),
    clave,
  };
}

/** Lo que recibe compras_editar. */
export function edicionParaLaBase(datos: DatosDeLoQueVino, clave: string) {
  return {
    compra_id: datos.compraId,
    renglones: juntarRenglones(datos.renglones),
    otros_cargos_centavos: centavos(datos.otrosCargos),
    factura: datos.factura.trim(),
    diferencia: diferenciaParaLaBase(datos.diferencia),
    clave,
  };
}
