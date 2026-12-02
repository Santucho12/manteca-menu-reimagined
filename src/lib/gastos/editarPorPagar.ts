// Editar lo por pagar (pedido 185): de única vez, todo; de un fijo, solo el monto, la descripción
// y el medio de ese pago; de una compra, no lo que sale de lo que vino. La base lo vuelve a exigir.
import { z } from 'zod';
import { exito, fallo, type Resultado } from '../resultado';
import type { Cliente } from '../supabase/cliente';
import { recurrentePorId } from './consultas';
import { alCambiar, MENSAJES_DE_GASTOS } from './escritura';
import { esquemaGasto, type MedioDePago } from './esquemas';
import { porPagarDelFijo } from './pagos';
import type { ItemPorPagar } from './porPagar';
import { centavosDeMonto, montoParaEditar } from './plata';
import { esFechaValida } from './vencimientos';

const { categoriaId, monto, descripcion, proveedorId, medioDePago, fecha } = esquemaGasto.shape;

export const esquemaPorPagarEditado = z
  .object({
    porPagarId: z.uuid().optional(),
    fijoId: z.uuid().optional(),
    vencimientoDelFijo: fecha.optional(),
    fecha,
    categoriaId,
    monto,
    descripcion,
    proveedorId,
    // Vacío: se elige al pagarlo.
    medioDePago: z.union([z.literal(''), medioDePago]),
  })
  .refine((d) => Boolean(d.porPagarId) !== Boolean(d.fijoId && d.vencimientoDelFijo), {
    message: 'Eso ya no está por pagar. Recargá la página.',
  });

export type DatosDePorPagar = z.infer<typeof esquemaPorPagarEditado>;

type Cual = { porPagarId: string } | { fijoId: string; vencimientoDelFijo: string };

const esId = (texto: string) => z.uuid().safeParse(texto).success;

/** La dirección: el id de lo anotado, o "fijo_fecha" si el fijo todavía no lo dejó cargado. */
export function leerClave(clave: string): Cual | null {
  if (esId(clave)) return { porPagarId: clave };
  const [fijoId = '', vence = ''] = clave.split('_');
  if (!esId(fijoId) || !esFechaValida(vence)) return null;
  return { fijoId, vencimientoDelFijo: vence };
}

type ParaEnlazar = Pick<ItemPorPagar, 'porPagarId' | 'fijoId' | 'vencimiento'> &
  Pick<ItemPorPagar, 'pausado' | 'quitado'>;

/** Adónde lleva cada fila: un pausado no tiene pago que editar y lo quitado primero vuelve. */
export function enlaceDelPorPagar(item: ParaEnlazar): string | undefined {
  if (item.quitado) return undefined;
  if (item.pausado) return `/admin/gastos/fijos/${item.fijoId}`;
  const clave = item.porPagarId ?? `${item.fijoId}_${item.vencimiento}`;
  return `/admin/gastos/por-pagar/${clave}`;
}

type Como = { esFijo: boolean; deCompra: boolean };

/** Solo viaja lo que se puede cambiar en cada caso: el resto no se toca. */
export function cambiosDelPorPagar(datos: DatosDePorPagar, { esFijo, deCompra }: Como) {
  const siempre = {
    descripcion: datos.descripcion.trim() || null,
    medio_de_pago: (datos.medioDePago || null) as MedioDePago | null,
  };
  const monto_centavos = centavosDeMonto(datos.monto)!;
  if (esFijo) return { ...siempre, monto_centavos };
  if (deCompra) return { ...siempre, vencimiento: datos.fecha };
  return {
    ...siempre,
    monto_centavos,
    vencimiento: datos.fecha,
    categoria_id: datos.categoriaId,
    proveedor_id: datos.proveedorId || null,
  };
}

type Fila = {
  vencimiento: string;
  categoria_id: string;
  monto_centavos: number;
  descripcion: string | null;
  proveedor_id: string | null;
  medio_de_pago: MedioDePago | null;
};

const paraElFormulario = (cual: Cual, fila: Fila): DatosDePorPagar => ({
  ...cual,
  fecha: fila.vencimiento,
  categoriaId: fila.categoria_id,
  monto: montoParaEditar(fila.monto_centavos),
  descripcion: fila.descripcion ?? '',
  proveedorId: fila.proveedor_id ?? '',
  medioDePago: fila.medio_de_pago ?? '',
});

export type PorPagarParaEditar = Como & {
  fijoId: string | null;
  /** La compra de lo que vino, si es de una compra: se ve y se edita aparte (pedido 190). */
  compraId: string | null;
  inicial: DatosDePorPagar;
};

const COLUMNAS =
  'vencimiento, categoria_id, monto_centavos, descripcion, proveedor_id, medio_de_pago, ' +
  'recurrente_id, compra_id, pagos:gastos(anulado)';

type Anotado = Fila & {
  recurrente_id: string | null;
  compra_id: string | null;
  pagos: { anulado: boolean }[];
};

/** Lo anotado y vigente: ni quitado ni pagado. */
async function anotado(cliente: Cliente, id: string): Promise<Anotado | null> {
  const { data, error } = await cliente
    .from('gastos_por_pagar')
    .select(COLUMNAS)
    .eq('id', id)
    .eq('anulado', false)
    .maybeSingle();
  if (error) throw new Error(`No pudimos leer lo por pagar: ${error.message}`);
  const fila = data as unknown as Anotado | null;
  return fila && fila.pagos.every((pago) => pago.anulado) ? fila : null;
}

async function delAnotado(cliente: Cliente, id: string): Promise<PorPagarParaEditar | null> {
  const fila = await anotado(cliente, id);
  if (!fila) return null;
  return {
    esFijo: fila.recurrente_id !== null,
    deCompra: fila.compra_id !== null,
    fijoId: fila.recurrente_id,
    compraId: fila.compra_id,
    inicial: paraElFormulario({ porPagarId: id }, fila),
  };
}

type DeUnFijo = Extract<Cual, { fijoId: string }>;

async function delQueViene(cliente: Cliente, cual: DeUnFijo): Promise<PorPagarParaEditar | null> {
  const fijo = await recurrentePorId(cliente, cual.fijoId);
  if (!fijo?.activo) return null;
  const inicial = paraElFormulario(cual, { ...fijo, vencimiento: cual.vencimientoDelFijo });
  return { esFijo: true, deCompra: false, fijoId: cual.fijoId, compraId: null, inicial };
}

/** Lo que muestra la pantalla de edición, o null si ya no está por pagar. */
export async function porPagarParaEditar(cliente: Cliente, clave: string) {
  const cual = leerClave(clave);
  if (!cual) return null;
  return 'porPagarId' in cual ? delAnotado(cliente, cual.porPagarId) : delQueViene(cliente, cual);
}

/** El próximo pago de un fijo se carga recién al guardarlo, para poder cambiar ese solo. */
async function idParaEditar(cliente: Cliente, datos: DatosDePorPagar) {
  if (datos.porPagarId) return exito({ id: datos.porPagarId });
  return porPagarDelFijo(cliente, datos.fijoId!, datos.vencimientoDelFijo!);
}

export async function editarPorPagar(cliente: Cliente, datos: DatosDePorPagar): Promise<Resultado> {
  const cual = await idParaEditar(cliente, datos);
  if (!cual.ok) return cual;
  const fila = await anotado(cliente, cual.datos.id);
  if (!fila) return fallo(MENSAJES_DE_GASTOS.yaNoPorPagar);
  const como = { esFijo: fila.recurrente_id !== null, deCompra: fila.compra_id !== null };
  const cambios = cambiosDelPorPagar(datos, como);
  return alCambiar(
    await cliente.from('gastos_por_pagar').update(cambios).eq('id', cual.datos.id).select('id'),
  );
}
