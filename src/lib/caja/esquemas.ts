import { z } from 'zod';
import { centavosDeMonto } from '../gastos/plata';
import { esFechaValida } from '../gastos/vencimientos';
import { quedaDeMas } from './queda';

/** Un monto de la caja: vacio o cero valen cero (un medio sin ventas); undefined si no se entiende. */
export function centavosDeCaja(texto: string): number | undefined {
  const limpio = texto.trim();
  if (limpio === '' || /^0+(,0{1,2})?$/.test(limpio)) return 0;
  return centavosDeMonto(limpio);
}

const MAL_ESCRITO = 'Escribí el monto en pesos, con coma para los centavos: 12.345,50.';
const seEntiende = (texto: string) => centavosDeCaja(texto) !== undefined;

// Un medio sin ventas se deja vacio.
const montoOpcional = z.string().refine(seEntiende, MAL_ESCRITO);
const montoPedido = (falta: string) =>
  z.string().trim().min(1, falta).refine(seEntiende, MAL_ESCRITO);
export const montoMayorQueCero = z
  .string()
  .refine((texto) => centavosDeMonto(texto) !== undefined, MAL_ESCRITO);

// El renglón que vino de lo anotado en el turno lleva su id; uno nuevo, vacío (pedido 105).
const idDeOrigen = z.union([z.literal(''), z.uuid()]);

const retiro = z.object({
  monto: montoMayorQueCero,
  quien: z.string().trim().min(1, 'Escribí quién retiró.').max(80, 'Usá hasta 80 caracteres.'),
  movimientoId: idDeOrigen,
});
const ingreso = z.object({
  monto: montoMayorQueCero,
  detalle: z.string().trim().min(1, 'Escribí de dónde vino.').max(80, 'Usá hasta 80 caracteres.'),
  movimientoId: idDeOrigen,
});
const gasto = z.object({
  monto: montoMayorQueCero,
  descripcion: z
    .string()
    .trim()
    .min(1, 'Escribí en qué se gastó.')
    .max(200, 'Usá hasta 200 caracteres.'),
  categoriaId: z.uuid('Elegí la categoría.'),
  gastoId: idDeOrigen,
});

// Lo que dice la facturación de un tipo de venta controlado: el total, y si se quiere la cantidad.
const control = z.object({
  canalId: z.uuid(),
  total: montoPedido('Escribí cuánto facturó.'),
  cantidad: z.string().trim().regex(/^\d*$/, 'La cantidad es un número entero.'),
});

const esquemaBase = z.object({
  fecha: z.string().refine(esFechaValida, 'Elegí una fecha válida.'),
  // 1 es el Mediodía y 2 la Noche: el formulario lo maneja como texto.
  turno: z.enum(['1', '2'], 'Elegí el turno.'),
  fondoInicial: montoPedido('Escribí con cuánto arrancó la caja.'),
  efectivo: montoPedido('Escribí cuánto efectivo hay en la caja.'),
  credito: montoOpcional,
  debito: montoOpcional,
  qr: montoOpcional,
  transferencia: montoOpcional,
  quedaEnCaja: montoPedido('Escribí con cuánto queda la caja.'),
  comentario: z.string().trim().max(500, 'Usá hasta 500 caracteres.'),
  retiros: z.array(retiro),
  ingresos: z.array(ingreso),
  controles: z.array(control),
  gastos: z.array(gasto),
  /** Lo anotado en el turno que el formulario mostró: lo que se sacó de ahí, se sacó a propósito. */
  vistos: z.array(z.uuid()),
});

// Lo que queda para mañana sale del efectivo contado: mas que eso es un monto mal escrito.
function quedaPosible(datos: z.infer<typeof esquemaBase>, ctx: z.RefinementCtx) {
  const efectivo = centavosDeCaja(datos.efectivo);
  const queda = centavosDeCaja(datos.quedaEnCaja);
  if (efectivo === undefined || queda === undefined || !quedaDeMas(efectivo, queda)) return;
  ctx.addIssue({
    code: 'custom',
    path: ['quedaEnCaja'],
    message: 'No puede quedar más efectivo del que contaste.',
  });
}

export const esquemaCierre = esquemaBase.superRefine(quedaPosible);

export const esquemaAnulacionDeCierre = z.object({
  id: z.uuid(),
  motivo: z.string().trim().min(1, 'Escribí el motivo.').max(300, 'Usá hasta 300 caracteres.'),
});
export const esquemaTolerancia = z.object({ tolerancia: montoPedido('Escribí la tolerancia.') });
export const esquemaDiferenciaGrande = z.object({
  diferenciaGrande: montoPedido('Escribí desde cuánto es una diferencia grande.'),
});

/** Marcar un día como que el local no abrió (marcar) o deshacer la marca. */
export const esquemaSinAbrir = z.object({
  fecha: z.string().refine(esFechaValida, 'Elegí una fecha válida.'),
  marcar: z.boolean(),
});

/** Editar un cierre: lo mismo que cargarlo, con el cierre que se cambia. */
export const esquemaEdicion = esquemaBase.extend({ id: z.uuid() }).superRefine(quedaPosible);

export type DatosDeCierre = z.infer<typeof esquemaCierre>;

const centavos = (texto: string) => centavosDeCaja(texto)!;

/** Lo que recibe la funcion de la base: sin local ni autor, que salen de la sesion. */
export function cierreParaLaBase(datos: DatosDeCierre) {
  return {
    fecha: datos.fecha,
    turno: Number(datos.turno),
    fondo_inicial_centavos: centavos(datos.fondoInicial),
    efectivo_centavos: centavos(datos.efectivo),
    credito_centavos: centavos(datos.credito),
    debito_centavos: centavos(datos.debito),
    qr_centavos: centavos(datos.qr),
    transferencia_centavos: centavos(datos.transferencia),
    queda_en_caja_centavos: centavos(datos.quedaEnCaja),
    comentario: datos.comentario.trim() || null,
    ...salidasParaLaBase(datos),
    controles: datos.controles.map((c) => ({
      canal_id: c.canalId,
      total_centavos: centavos(c.total),
      cantidad: c.cantidad === '' ? null : Number(c.cantidad),
    })),
  };
}

const origen = (id: string) => id || null;

const retiroParaLaBase = (r: DatosDeCierre['retiros'][number]) => ({
  monto_centavos: centavos(r.monto),
  quien: r.quien.trim(),
  movimiento_id: origen(r.movimientoId),
});

const ingresoParaLaBase = (i: DatosDeCierre['ingresos'][number]) => ({
  monto_centavos: centavos(i.monto),
  detalle: i.detalle.trim(),
  movimiento_id: origen(i.movimientoId),
});

const gastoParaLaBase = (g: DatosDeCierre['gastos'][number]) => ({
  monto_centavos: centavos(g.monto),
  descripcion: g.descripcion.trim(),
  categoria_id: g.categoriaId,
  gasto_id: origen(g.gastoId),
});

// Lo que salio y entro de la caja en el turno, cada renglon con lo anotado de donde vino.
function salidasParaLaBase({ retiros, ingresos, gastos, vistos }: DatosDeCierre) {
  return {
    retiros: retiros.map(retiroParaLaBase),
    ingresos: ingresos.map(ingresoParaLaBase),
    gastos: gastos.map(gastoParaLaBase),
    vistos,
  };
}
