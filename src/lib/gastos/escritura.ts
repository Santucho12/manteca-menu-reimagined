import { exito, fallo, type Resultado } from '../resultado';
import { NO_PAGA_LA_SUYA } from '../proveedores/saldoDeLaDeuda';
import type { Cliente } from '../supabase/cliente';
import { recurrentePorId } from './consultas';
import {
  fijoParaLaBase,
  gastoParaLaBase,
  MENSAJE_DE_REPETIDO,
  porPagarParaLaBase,
  recurrenteParaLaBase,
  type DatosDeCarga,
  type DatosDeCategoria,
  type DatosDeClasificacion,
  type DatosDeFijo,
  type DatosDeGasto,
  type MedioDePago,
} from './esquemas';
import { cambiaLaSerie } from './fijos';
import { tipoDeLaCarga } from './tablero';

export const MENSAJES_DE_GASTOS = {
  sinPermiso: 'No tenés permiso para hacer esto.',
  noDisponible: 'Eso ya no está disponible. Recargá la página.',
  categoriaNoDisponible: 'Esa categoría ya no está disponible. Elegí otra.',
  pideProveedor: 'Esta categoría pide un proveedor. Elegilo de la lista.',
  proveedorNoDisponible: 'Ese proveedor está desactivado. Elegí otro.',
  anulado: 'Este gasto está anulado y ya no se puede cambiar.',
  sinMotivo: 'Escribí el motivo de la anulación.',
  deSistema: '"Sin clasificar" no se puede renombrar ni desactivar.',
  categoriaRepetida: 'Ya hay una categoría con ese nombre.',
  deCierre:
    'Este gasto salió de un cierre de caja: el monto, la fecha y el medio de pago se corrigen anulando el cierre.',
  anularDeCierre: 'Este gasto salió de un cierre de caja: se anula anulando el cierre.',
  efectivoDeCaja:
    'El efectivo de la caja sale por el cierre del día: que lo cargue quien cierra la caja.',
  proximoPagoPasado: 'El próximo pago tiene que ser después de hoy.',
  yaPagado: 'Ese pago ya estaba anotado.',
  yaNoPorPagar: 'Eso ya no está por pagar. Recargá la página.',
  yaEstaPagado: 'Ya está pagado: si no corresponde, anulá el pago desde Pagados.',
  deUnaCompra:
    'Es el gasto de una compra con lo que vino: se anula con «Anular el gasto y lo que vino» y su monto se corrige editando lo que vino.',
  mercaderiaFija: 'La Mercadería no se desactiva: es la de las compras.',
  noEsDelFijo: 'Esa fecha no es un próximo pago del fijo.',
  noEstaQuitado: 'Eso ya está por pagar. Recargá la página.',
  quitadoDeCompra: 'Lo de una compra no vuelve: cargala de nuevo con lo que vino.',
  pagadoNoSeEdita: 'Ya está pagado: corregilo desde Pagados.',
  delFijoNoSeEdita: 'La fecha, la categoría y el proveedor son los del gasto fijo.',
  posibleRepetido: MENSAJE_DE_REPETIDO,
  saldoNoSeUsa: 'Ese saldo a favor no se puede usar en este pago.',
  sinSaldo: 'No te alcanza el saldo a favor de este proveedor.',
  notaYaUsada: 'Esa nota de crédito ya se usó en un pago: primero anulá ese pago.',
  notaNoSeCarga: 'No pudimos cargar la nota: revisá el proveedor y el monto.',
  notaNoSeEdita:
    'Una nota de crédito no se corrige: anulala y cargá la correcta desde la ficha del proveedor.',
  proveedorDeLaCompra:
    'El proveedor es el de la compra: si no era ese, anulala y cargala de nuevo.',
  proveedorDelSaldo: 'Se pagó con el saldo a favor de ese proveedor: si no era ese, anulá el pago.',
  pagoDeMas: 'Es más de lo que se debe: revisá el monto.',
  yaNoEsta: 'Algo de lo elegido ya no está por pagar. Volvé a abrirlo.',
  primeroLoQueQuedaba: 'Primero anulá el pago de lo que quedaba: está en Pagados.',
  montoNoValido: 'Ese monto no es válido. Revisalo.',
  generico: 'No pudimos guardarlo. Revisá los datos e intentá de nuevo.',
} as const;

const POR_CODIGO: Record<string, string> = {
  '42501': MENSAJES_DE_GASTOS.sinPermiso,
  PG201: MENSAJES_DE_GASTOS.categoriaNoDisponible,
  PG202: MENSAJES_DE_GASTOS.pideProveedor,
  PG203: MENSAJES_DE_GASTOS.proveedorNoDisponible,
  PG204: MENSAJES_DE_GASTOS.anulado,
  PG205: MENSAJES_DE_GASTOS.sinMotivo,
  PG206: MENSAJES_DE_GASTOS.deSistema,
  '23505': MENSAJES_DE_GASTOS.categoriaRepetida,
  PC305: MENSAJES_DE_GASTOS.deCierre,
  PC306: MENSAJES_DE_GASTOS.anularDeCierre,
  PG207: MENSAJES_DE_GASTOS.efectivoDeCaja,
  PG208: MENSAJES_DE_GASTOS.proximoPagoPasado,
  PG209: MENSAJES_DE_GASTOS.yaNoPorPagar,
  PG210: MENSAJES_DE_GASTOS.yaEstaPagado,
  PG211: MENSAJES_DE_GASTOS.noEsDelFijo,
  PG212: MENSAJES_DE_GASTOS.deUnaCompra,
  PG214: MENSAJES_DE_GASTOS.noEstaQuitado,
  PG215: MENSAJES_DE_GASTOS.quitadoDeCompra,
  PG216: MENSAJES_DE_GASTOS.pagadoNoSeEdita,
  PG217: MENSAJES_DE_GASTOS.delFijoNoSeEdita,
  PG213: MENSAJES_DE_GASTOS.mercaderiaFija,
  PG218: MENSAJES_DE_GASTOS.proveedorDeLaCompra,
  PG219: MENSAJES_DE_GASTOS.proveedorDelSaldo,
  PG220: MENSAJES_DE_GASTOS.saldoNoSeUsa,
  PG221: MENSAJES_DE_GASTOS.sinSaldo,
  PG222: MENSAJES_DE_GASTOS.notaNoSeCarga,
  PG223: NO_PAGA_LA_SUYA,
  PG224: MENSAJES_DE_GASTOS.notaYaUsada,
  PG230: MENSAJES_DE_GASTOS.pagoDeMas,
  PG231: MENSAJES_DE_GASTOS.yaNoEsta,
  PG232: MENSAJES_DE_GASTOS.primeroLoQueQuedaba,
  PG233: MENSAJES_DE_GASTOS.montoNoValido,
};

type Respuesta = {
  data: { id: string }[] | { id: string } | null;
  error: { code?: string } | null;
};

export const mensajeDe = (error: { code?: string }) =>
  POR_CODIGO[error.code ?? ''] ?? MENSAJES_DE_GASTOS.generico;

export function alCrear({ data, error }: Respuesta): Resultado<{ id: string }> {
  if (error) return fallo(mensajeDe(error));
  return exito({ id: (data as { id: string }).id });
}

// RLS no da error si la fila no es del local: se comprueba que haya cambiado una.
export function alCambiar({ data, error }: Respuesta): Resultado {
  if (error) return fallo(mensajeDe(error));
  return (data as { id: string }[]).length === 1
    ? exito(undefined)
    : fallo(MENSAJES_DE_GASTOS.noDisponible);
}

async function gastoDeLaClave(cliente: Cliente, clave: string) {
  return alCrear(await cliente.from('gastos').select('id').eq('clave', clave).single());
}

/** La misma carga mandada dos veces (un toque repetido, un reintento) devuelve el mismo gasto. */
export async function crearGasto(cliente: Cliente, datos: DatosDeGasto) {
  const fila = { ...gastoParaLaBase(datos), clave: datos.clave ?? null };
  const creado = await cliente.from('gastos').insert(fila).select('id').single();
  if (creado.error?.code === '23505' && datos.clave) return gastoDeLaClave(cliente, datos.clave);
  return alCrear(creado);
}

async function esNotaDeCredito(cliente: Cliente, id: string): Promise<boolean> {
  const { data } = await cliente
    .from('gastos')
    .select('es_nota_de_credito')
    .eq('id', id)
    .maybeSingle();
  return data?.es_nota_de_credito === true;
}

/**
 * Una nota va en negativo y el formulario de un gasto la guardaba en positivo: el saldo a favor
 * pasaba a ser deuda (pedido 238). La consulta ya la deja afuera; acá se dice por qué no cambió.
 */
async function sinTocarNotas(cliente: Cliente, id: string, respuesta: Respuesta) {
  const resultado = alCambiar(respuesta);
  if (resultado.ok || !(await esNotaDeCredito(cliente, id))) return resultado;
  return fallo(MENSAJES_DE_GASTOS.notaNoSeEdita);
}

export async function editarGasto(cliente: Cliente, id: string, datos: DatosDeGasto) {
  const respuesta = await cliente
    .from('gastos')
    .update(gastoParaLaBase(datos))
    .eq('id', id)
    .eq('es_nota_de_credito', false)
    .select('id');
  return sinTocarNotas(cliente, id, respuesta);
}

/** Quien y cuando los anota la base; lo anulado no cuenta en los totales. */
export async function anularGasto(cliente: Cliente, id: string, motivo: string) {
  return alCambiar(
    await cliente
      .from('gastos')
      .update({ anulado: true, motivo_anulacion: motivo })
      .eq('id', id)
      .select('id'),
  );
}

async function recurrenteDeLaClave(cliente: Cliente, clave: string) {
  return alCrear(await cliente.from('gastos_recurrentes').select('id').eq('clave', clave).single());
}

/** Un fijo nuevo; la misma carga mandada dos veces devuelve el mismo fijo. */
export async function crearRecurrente(cliente: Cliente, datos: DatosDeCarga) {
  const creado = await cliente
    .from('gastos_recurrentes')
    .insert(recurrenteParaLaBase(datos))
    .select('id')
    .single();
  if (creado.error?.code === '23505' && datos.clave) {
    return recurrenteDeLaClave(cliente, datos.clave);
  }
  return alCrear(creado);
}

async function porPagarDeLaClave(cliente: Cliente, clave: string) {
  return alCrear(await cliente.from('gastos_por_pagar').select('id').eq('clave', clave).single());
}

/** Algo por pagar; la misma carga mandada dos veces devuelve lo mismo. */
export async function crearPorPagar(cliente: Cliente, datos: DatosDeCarga) {
  const creado = await cliente
    .from('gastos_por_pagar')
    .insert(porPagarParaLaBase(datos))
    .select('id')
    .single();
  if (creado.error?.code === '23505' && datos.clave) return porPagarDeLaClave(cliente, datos.clave);
  return alCrear(creado);
}

export type TipoDeCarga = 'gasto' | 'fijo' | 'porPagar';

// La misma regla que muestra el resumen al costado de la carga.
const tipoDeCarga = (datos: DatosDeCarga): TipoDeCarga => tipoDeLaCarga(datos);

const CARGAR: Record<TipoDeCarga, typeof crearRecurrente> = {
  fijo: crearRecurrente,
  porPagar: crearPorPagar,
  // Lo pagado trae el medio: el esquema lo exige.
  gasto: (cliente, datos) =>
    crearGasto(cliente, { ...datos, medioDePago: datos.medioDePago as MedioDePago }),
};

/**
 * Otro gasto vigente del mismo proveedor, monto y día. El de la misma clave no cuenta: es el
 * mismo formulario mandado dos veces, y crearGasto devuelve ese gasto.
 */
async function hayOtroIgual(cliente: Cliente, datos: DatosDeCarga): Promise<boolean> {
  const fila = gastoParaLaBase({ ...datos, medioDePago: datos.medioDePago as MedioDePago });
  if (!fila.proveedor_id) return false;
  const consulta = cliente
    .from('gastos')
    .select('id', { count: 'exact', head: true })
    .eq('proveedor_id', fila.proveedor_id)
    .eq('monto_centavos', fila.monto_centavos)
    .eq('fecha', fila.fecha)
    .eq('anulado', false);
  const { count } = await (datos.clave
    ? consulta.or(`clave.is.null,clave.neq.${datos.clave}`)
    : consulta);
  return (count ?? 0) > 0;
}

/** Cargar gasto: pagado, por pagar, o un fijo que deja cada pago por pagar en su fecha. */
export async function cargarGasto(
  cliente: Cliente,
  datos: DatosDeCarga,
): Promise<Resultado<{ id: string; tipo: TipoDeCarga }>> {
  const tipo = tipoDeCarga(datos);
  if (tipo === 'gasto' && !datos.cargarIgual && (await hayOtroIgual(cliente, datos))) {
    return fallo(MENSAJES_DE_GASTOS.posibleRepetido);
  }
  const resultado = await CARGAR[tipo](cliente, datos);
  return resultado.ok ? exito({ id: resultado.datos.id, tipo }) : resultado;
}

/** Editar un fijo: si cambian la fecha o la frecuencia, cuenta desde el próximo pago. */
export async function editarRecurrente(
  cliente: Cliente,
  id: string,
  datos: DatosDeFijo,
  hoy: string,
) {
  const actual = await recurrentePorId(cliente, id);
  if (!actual) return fallo(MENSAJES_DE_GASTOS.noDisponible);
  const fila = fijoParaLaBase(datos, cambiaLaSerie(actual, datos, hoy));
  return alCambiar(await cliente.from('gastos_recurrentes').update(fila).eq('id', id).select('id'));
}

/** Clasificar cambia solo la categoría y el proveedor: el monto de un gasto de caja no se toca. */
export async function clasificarGasto(cliente: Cliente, datos: DatosDeClasificacion) {
  const cambios = { categoria_id: datos.categoriaId, proveedor_id: datos.proveedorId || null };
  const respuesta = await cliente
    .from('gastos')
    .update(cambios)
    .eq('id', datos.id)
    .eq('anulado', false)
    .eq('es_nota_de_credito', false)
    .select('id');
  return sinTocarNotas(cliente, datos.id, respuesta);
}

export async function cambiarEstadoDeRecurrente(cliente: Cliente, id: string, activo: boolean) {
  return alCambiar(
    await cliente.from('gastos_recurrentes').update({ activo }).eq('id', id).select('id'),
  );
}

const categoriaParaLaBase = (datos: DatosDeCategoria) => ({
  nombre: datos.nombre.trim(),
  pide_proveedor: datos.pideProveedor,
});

export async function crearCategoria(cliente: Cliente, datos: DatosDeCategoria) {
  return alCrear(
    await cliente
      .from('categorias_de_gasto')
      .insert(categoriaParaLaBase(datos))
      .select('id')
      .single(),
  );
}

export async function editarCategoria(cliente: Cliente, id: string, datos: DatosDeCategoria) {
  return alCambiar(
    await cliente
      .from('categorias_de_gasto')
      .update(categoriaParaLaBase(datos))
      .eq('id', id)
      .select('id'),
  );
}

export async function cambiarEstadoDeCategoria(cliente: Cliente, id: string, activo: boolean) {
  return alCambiar(
    await cliente.from('categorias_de_gasto').update({ activo }).eq('id', id).select('id'),
  );
}
