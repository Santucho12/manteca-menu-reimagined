import { cache } from 'react';
import { productosDebajoDelMinimo } from '../costos/consultas';
import { listarCierres } from '../caja/consultas';
import { turnosPendientes } from '../caja/consultasDeTurnos';
import type { FiltrosDeControl } from '../caja/pantalla';
import { listarRecurrentes } from '../gastos/consultas';
import { proximosPagos } from '../gastos/fijos';
import { pagosPendientes, vencimientosTomados } from '../gastos/pagos';
import { itemsPorPagar } from '../gastos/porPagar';
import { datosDelResultado, ventasPorDia, ventasPorProducto } from '../reportes/consultas';
import { periodoAnterior, sumarDias } from '../reportes/periodos';
import { resultadoPorMes } from '../reportes/resultado';
import { productosDelReporte } from '../reportes/ventas';
import type { Cliente } from '../supabase/cliente';
import { contarPendientes, listarUsuarios } from '../usuarios/consultas';
import {
  detalleDeCierres,
  detalleDeGastos,
  detalleDePagos,
  detalleDePendientes,
  detalleDeVentas,
} from './detallesDeAvisos';
import type { TurnoSinCierre } from './avisoDeSinCierre';
import { avisosDeCaja } from './avisosDeCaja';
import { avisosDeInicio, type Aviso, type ConFecha, type DatosDeAvisos } from './avisos';
import { masVendidos, mesEnCurso, ultimosDoceMeses } from './meses';
import { pagosParaAvisar, type PagosParaAvisar } from './pagos';
import { casosDeProveedores } from './casosDeProveedores';
import { leerProveedoresParaAvisar } from './lecturasDeProveedores';
import { semanaContraSemana, rangoDeSemanas } from './semana';
import { avisosNuevosDeVentas } from './lecturasDeVentas';
import { casosDeMateriaPrima } from './casosDeMateriaPrima';
import { leerMateriaPrima } from './lecturasDeMateriaPrima';
import { casosDeMenu } from './casosDeMenu';
import { leerMenuParaAvisar } from './lecturasDeMenu';
import { casosDeRecetas } from './casosDeRecetas';
import { leerRecetasParaAvisar } from './lecturasDeRecetas';
import { ventasParaAvisar } from './ventasParaAvisar';

type Respuesta = {
  data: { fecha: string }[] | null;
  count: number | null;
  error: { message: string } | null;
};

function conFecha(r: Respuesta): ConFecha {
  if (r.error) throw new Error(`No pudimos leer los avisos: ${r.error.message}`);
  return { cantidad: r.count ?? 0, desde: r.data?.[0]?.fecha ?? null };
}

const DIAS_DE_AVISO = 7;

const filtrosDeAyer = (desde: string, hasta: string): FiltrosDeControl => ({
  desde,
  hasta,
  personaId: null,
  estado: null,
  anulados: false,
  pagina: 1,
});

// Sin "revisado" un cierre con diferencia no se apaga solo: el aviso mira la ultima semana.
export async function cierresConDiferencia(cliente: Cliente, hoy: string): Promise<ConFecha> {
  const filtros = {
    ...filtrosDeAyer(sumarDias(hoy, -DIAS_DE_AVISO), hoy),
    estado: 'con_diferencia' as const,
  };
  const lista = await listarCierres(cliente, { ...filtros, pagina: 1 });
  const fechas = lista.filas.map((fila) => fila.fecha).sort();
  return {
    cantidad: lista.total,
    desde: fechas[0] ?? null,
    detalle: detalleDeCierres(lista.filas),
  };
}

// Un solo viaje: la categoria de sistema se filtra en el mismo pedido de los gastos.
export async function gastosSinClasificar(
  cliente: Cliente,
): Promise<DatosDeAvisos['sinClasificar']> {
  const gastos = await cliente
    .from('gastos')
    .select('fecha, categoria_id, categoria:categorias_de_gasto!inner(de_sistema)', {
      count: 'exact',
    })
    .eq('categoria.de_sistema', true)
    .eq('anulado', false)
    .order('fecha')
    .limit(1);
  return { ...conFecha(gastos), categoriaId: gastos.data?.[0]?.categoria_id ?? null };
}

// La suma de lo que espera categoría, para el detalle del aviso.
async function totalSinClasificar(cliente: Cliente): Promise<number> {
  const { data, error } = await cliente
    .from('gastos')
    .select('monto_centavos, categoria:categorias_de_gasto!inner(de_sistema)')
    .eq('categoria.de_sistema', true)
    .eq('anulado', false);
  if (error) throw new Error(`No pudimos leer los avisos: ${error.message}`);
  return data.reduce((suma, gasto) => suma + gasto.monto_centavos, 0);
}

async function nombresDePendientes(cliente: Cliente): Promise<string[]> {
  const lista = await listarUsuarios(cliente, { busqueda: null, estado: 'pendientes', pagina: 1 });
  return lista.filas.map((fila) => fila.nombre);
}

// Hasta dónde se busca un turno sin cierre: antes se miraba solo ayer (pedido 243).
const DIAS_DE_TURNOS = 60;

/** Los turnos con ventas en la caja y sin cierre (la base ya saca los dias sin abrir). */
export async function turnosSinCierre(
  cliente: Cliente,
  hoy: string,
): Promise<DatosDeAvisos['sinCierre']> {
  const ayer = sumarDias(hoy, -1);
  const pendientes = await turnosPendientes(cliente, sumarDias(hoy, -DIAS_DE_TURNOS), ayer);
  if (pendientes.length === 0) return null;
  const porDia = (a: TurnoSinCierre, b: TurnoSinCierre) =>
    a.fecha.localeCompare(b.fecha) || a.turno - b.turno;
  return { ayer, turnos: [...pendientes].sort(porDia) };
}

function detallesDeAvisos(
  cierres: ConFecha,
  gastos: ConFecha,
  ventas: Parameters<typeof detalleDeVentas>[0],
  totalDeGastos: number,
  pendientes: string[],
  deCaja: NonNullable<DatosDeAvisos['detalles']> = {},
): NonNullable<DatosDeAvisos['detalles']> {
  const v = detalleDeVentas(ventas);
  return {
    ...deCaja,
    cierres: cierres.detalle,
    pendientes: detalleDePendientes(pendientes),
    gastos: detalleDeGastos(totalDeGastos, gastos.desde),
    descuentos: v.descuentos,
    editadas: v.editadas,
  };
}

// Todo en una tanda: cada viaje a la base suma tiempo.
const leerLosAvisos = (cliente: Cliente, hoy: string) =>
  Promise.all([
    cierresConDiferencia(cliente, hoy),
    turnosSinCierre(cliente, hoy),
    contarPendientes(cliente),
    gastosSinClasificar(cliente),
    ventasParaAvisar(cliente, hoy),
    totalSinClasificar(cliente),
    nombresDePendientes(cliente),
    avisosNuevosDeVentas(cliente, hoy),
    avisosDeCaja(cliente, hoy),
  ]);

export async function datosDeAvisos(cliente: Cliente, hoy: string): Promise<DatosDeAvisos> {
  const [
    conDiferencia,
    sinCierre,
    pendientes,
    sinClasificar,
    ventas,
    total,
    nombres,
    nuevos,
    caja,
  ] = await leerLosAvisos(cliente, hoy);
  const { resumen, ...cuentas } = ventas;
  const todos = [conDiferencia, sinClasificar, resumen, total, nombres, caja.detalles] as const;
  const base = { conDiferencia, sinCierre, pendientes, sinClasificar };
  return { ...base, ...caja.datos, ...cuentas, ...nuevos, detalles: detallesDeAvisos(...todos) };
}

/** Lo vencido y lo que vence esta semana, de la misma lista que muestra Próximos pagos de Gastos. */
export async function pagosDelInicio(cliente: Cliente, hoy: string): Promise<PagosParaAvisar> {
  const [recurrentes, pendientes, tomados] = await Promise.all([
    listarRecurrentes(cliente),
    pagosPendientes(cliente),
    vencimientosTomados(cliente, hoy),
  ]);
  // Todo lo vencido, también lo de un proveedor, que además avisa Proveedores (pedido 202).
  const items = itemsPorPagar(pendientes, proximosPagos(recurrentes, hoy, tomados));
  const aviso = pagosParaAvisar(items, hoy);
  const dentro = items.filter((pago) => pago.fecha <= sumarDias(hoy, 6));
  return { ...aviso, detalle: detalleDePagos(dentro, hoy) };
}

/**
 * Lo que avisan Costos, Materia prima, el Menu y Proveedores: los usan Inicio y los números del menú. Los
 * recargos son del admin: sin ellos, ni se leen (pedido 231).
 */
export async function casosDelCatalogo(cliente: Cliente, hoy: string, conMargenes: boolean) {
  const [debajoDelMinimo, materiaPrima, menu, proveedores, recetas] = await Promise.all([
    conMargenes ? productosDebajoDelMinimo(cliente) : [],
    leerMateriaPrima(cliente, hoy),
    leerMenuParaAvisar(cliente, hoy, conMargenes),
    leerProveedoresParaAvisar(cliente, hoy),
    leerRecetasParaAvisar(cliente),
  ]);
  return {
    proveedores: casosDeProveedores(proveedores, hoy),
    debajoDelMinimo,
    materiaPrima: casosDeMateriaPrima(materiaPrima, hoy),
    menu: casosDeMenu(menu),
    recetas: casosDeRecetas(recetas, hoy),
  };
}

/**
 * Lo que hay para atender. Con cache: en un mismo pedido lo usan Inicio y los números del menú, y
 * se lee una sola vez (pedido 243). Sin los recargos, que son del admin, es lo del encargado.
 */
export const avisosDelLocal = cache(
  async (cliente: Cliente, hoy: string, conMargenes: boolean): Promise<Aviso[]> => {
    const [avisos, pagos, catalogo] = await Promise.all([
      datosDeAvisos(cliente, hoy),
      pagosDelInicio(cliente, hoy),
      casosDelCatalogo(cliente, hoy, conMargenes),
    ]);
    return avisosDeInicio({ ...avisos, pagos, ...catalogo });
  },
);

/** El Inicio del encargado: lo que hay para atender, sin la plata del mes ni los recargos. */
export const avisosDelEncargado = (cliente: Cliente, hoy: string) =>
  avisosDelLocal(cliente, hoy, false);

// Todo sale a la vez: cada viaje a la base cuesta unos 300 ms y en serie se suman.
function leerElInicio(cliente: Cliente, hoy: string) {
  const mes = mesEnCurso(hoy);
  return Promise.all([
    datosDelResultado(cliente, mes),
    datosDelResultado(cliente, periodoAnterior(mes)),
    datosDelResultado(cliente, ultimosDoceMeses(hoy)),
    ventasPorProducto(cliente, mes),
    ventasPorDia(cliente, rangoDeSemanas(hoy)),
    avisosDelLocal(cliente, hoy, true),
  ]);
}

/** Todo lo de Inicio, con el mismo calculo que Reportes. */
export async function datosDelInicio(cliente: Cliente, hoy: string) {
  const [actual, anterior, anio, productos, dias, avisos] = await leerElInicio(cliente, hoy);
  return {
    avisos,
    actual,
    anterior,
    meses: resultadoPorMes(anio.ventas, anio.gastos),
    masVendidos: masVendidos(productosDelReporte(productos)),
    semana: semanaContraSemana(dias, hoy),
  };
}
