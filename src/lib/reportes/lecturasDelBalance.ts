import { turnosPendientes } from '../caja/consultasDeTurnos';
import { paraClasificar } from '../gastos/categorias';
import { listarRecurrentes } from '../gastos/consultas';
import { proximosPagos } from '../gastos/fijos';
import { pagosPendientes, vencimientosTomados } from '../gastos/pagos';
import { itemsPorPagar } from '../gastos/porPagar';
import type { Cliente } from '../supabase/cliente';
import type { LeidoDelBalance } from './balance';
import { cierresDelPeriodo, datosDelResultado, ventasPorMedio } from './consultas';
import { periodoDeLaTendencia } from './cuentaDelDueno';
import type { Periodo } from './periodos';

// Lo que necesita Balance (pedido 163): todo con lecturas que ya existen, con la sesión del admin.

/** Ventas y gastos del período y de los últimos seis meses, y los medios de pago. */
async function leerVentasYGastos(cliente: Cliente, periodo: Periodo) {
  const [actual, tendencia, medios] = await Promise.all([
    datosDelResultado(cliente, periodo),
    datosDelResultado(cliente, periodoDeLaTendencia(periodo)),
    ventasPorMedio(cliente, periodo),
  ]);
  return {
    ventas: actual.ventas,
    gastos: actual.gastos,
    tendencia: { ventas: tendencia.ventas, gastos: tendencia.gastos },
    medios,
  };
}

/** Lo por pagar armado como Próximos pagos de Gastos, para que los dos digan lo mismo. */
async function leerLoPorPagar(cliente: Cliente, hoy: string) {
  const [recurrentes, pendientes, tomados] = await Promise.all([
    listarRecurrentes(cliente),
    pagosPendientes(cliente),
    vencimientosTomados(cliente, hoy),
  ]);
  return itemsPorPagar(pendientes, proximosPagos(recurrentes, hoy, tomados));
}

/** Los cierres, los turnos sin cierre, lo sin clasificar y lo por pagar. */
async function leerCajaYPagos(cliente: Cliente, periodo: Periodo, hoy: string) {
  const [cierres, pendientes, sinClasificar, porPagar] = await Promise.all([
    cierresDelPeriodo(cliente, periodo),
    turnosPendientes(cliente, periodo.desde, periodo.hasta),
    paraClasificar(cliente),
    leerLoPorPagar(cliente, hoy),
  ]);
  return {
    cierres,
    turnosSinCierre: pendientes.length,
    sinClasificar: sinClasificar.gastos,
    porPagar,
  };
}

/** Todo lo que Balance necesita, leído en paralelo. */
export async function leerElBalance(
  cliente: Cliente,
  periodo: Periodo,
  hoy: string,
): Promise<LeidoDelBalance> {
  const [ventasYGastos, cajaYPagos] = await Promise.all([
    leerVentasYGastos(cliente, periodo),
    leerCajaYPagos(cliente, periodo, hoy),
  ]);
  return { ...ventasYGastos, ...cajaYPagos };
}
