import { exito, fallo, type Resultado } from '../resultado';
import type { Cliente } from '../supabase/cliente';
import type { Json } from '../supabase/tipos';
import {
  compraParaLaBase,
  comprasParaLaBase,
  edicionParaLaBase,
  desdeGastoParaLaBase,
  pedidoParaLaBase,
  type DatosDeCompra,
  type DatosDeCompras,
  type DatosDeLoQueVino,
  type DatosDePedido,
  type DatosDesdeGasto,
} from './esquemas';

export const MENSAJES_DE_COMPRAS: Record<string, string> = {
  '42501': 'No tenés permiso para hacer esto.',
  PU300: 'No tenés permiso para hacer esto.',
  PU301: 'Ese proveedor ya no está disponible. Recargá la página.',
  PU302: 'La fecha de la compra no puede ser futura.',
  PU303: 'Agregá al menos un artículo.',
  PU304: 'Un artículo no es de este proveedor o ya no está disponible. Revisalo.',
  PU305: 'La compra no puede ser de $0.',
  PU306: 'Ese pedido ya se recibió o se anuló. Recargá la página.',
  PU308: 'Esa compra ya no está disponible. Recargá la página.',
  PU309: 'Escribí el motivo.',
  PU310: 'Cada artículo lleva una cantidad.',
  PU312: 'Ese gasto ya tiene lo que vino o no es de Mercadería. Recargá la página.',
  PU313: 'Elegí qué pasó con la diferencia.',
  PU314: 'Lo que pagó la caja se corrige desde Caja: elegí otra opción.',
  PU315: 'Elegí cuándo vence lo que falta pagar.',
  PU316: 'Así el pago quedaría en $0: revisá lo que vino.',
  PU317: 'Agregá al menos un proveedor.',
  PC306: 'Un gasto de la caja se anula desde Caja. Acá podés sacarle lo que vino.',
  PG207: 'El efectivo de la caja sale por el cierre del día: elegí otro medio.',
  PG220: 'El saldo a favor que usás no puede pasar el total de la compra.',
  PG221: 'No te alcanza el saldo a favor de este proveedor.',
  PG224: 'La nota de crédito de esta compra ya se usó en otro pago: primero anulá ese pago.',
};
const GENERICO = 'No pudimos guardarla. Revisá los datos e intentá de nuevo.';
const mensajeDe = (error: { code?: string | null }) =>
  MENSAJES_DE_COMPRAS[error.code ?? ''] ?? GENERICO;

type Respuesta = { data: unknown; error: { code?: string } | null };

function resultadoDe(respuesta: Respuesta): Resultado<{ id: string }> {
  return respuesta.error
    ? fallo(mensajeDe(respuesta.error))
    : exito({ id: respuesta.data as string });
}

/** Recibe un pedido o carga una compra directa; la clave hace que el doble envio no duplique. */
export async function recibirCompra(cliente: Cliente, datos: DatosDeCompra, clave: string) {
  const datosDeLaBase = compraParaLaBase(datos, clave) as Json;
  return resultadoDe(await cliente.rpc('compras_recibir', { datos: datosDeLaBase }));
}

/** Una compra por proveedor, todas o ninguna (pedido 199): cada clave evita duplicar. */
export async function cargarCompras(
  cliente: Cliente,
  datos: DatosDeCompras,
): Promise<Resultado<{ ids: string[] }>> {
  const datosDeLaBase = comprasParaLaBase(datos) as Json;
  const respuesta = await cliente.rpc('compras_cargar_varias', { datos: datosDeLaBase });
  return respuesta.error ? fallo(mensajeDe(respuesta.error)) : exito({ ids: respuesta.data ?? [] });
}

export async function pedirCompra(cliente: Cliente, datos: DatosDePedido, clave: string) {
  return resultadoDe(
    await cliente.rpc('compras_pedir', { datos: pedidoParaLaBase(datos, clave) as Json }),
  );
}

export async function compraDesdeGasto(cliente: Cliente, datos: DatosDesdeGasto, clave: string) {
  const datosDeLaBase = desdeGastoParaLaBase(datos, clave) as Json;
  return resultadoDe(await cliente.rpc('compras_desde_gasto', { datos: datosDeLaBase }));
}

/** Anula todo (el gasto, lo por pagar y su pago) o, con soloElDetalle, saca lo que vino y deja el gasto. */
export async function anularCompra(
  cliente: Cliente,
  id: string,
  motivo: string,
  soloElDetalle = false,
): Promise<Resultado> {
  const { error } = await cliente.rpc('compras_anular', {
    la_compra: id,
    motivo,
    solo_el_detalle: soloElDetalle,
  });
  return error ? fallo(mensajeDe(error)) : exito(undefined);
}

/** Editar lo que vino (pedido 190): la base anula la versión anterior y crea la nueva. */
export async function editarLoQueVino(cliente: Cliente, datos: DatosDeLoQueVino, clave: string) {
  const datosDeLaBase = edicionParaLaBase(datos, clave) as Json;
  return resultadoDe(await cliente.rpc('compras_editar', { datos: datosDeLaBase }));
}

/** Anula el pedido anterior y crea el nuevo en un solo paso; la clave evita duplicarlo. */
export async function cambiarPedido(
  cliente: Cliente,
  pedidoId: string,
  datos: DatosDePedido,
  clave: string,
) {
  const datosDeLaBase = { ...pedidoParaLaBase(datos, clave), pedido_id: pedidoId } as Json;
  return resultadoDe(await cliente.rpc('compras_cambiar_pedido', { datos: datosDeLaBase }));
}
