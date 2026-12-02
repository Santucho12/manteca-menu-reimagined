import { cifrasDeCaja, type CierreDelReporte } from './caja';
import {
  avisosDeConfianza,
  deCada100,
  enQueSeFue,
  loQueDebes,
  type AvisoDeConfianza,
} from './cuentaDelDueno';
import { diaPorDia, retirosPorDia } from './diaPorDia';
import { puntosDeGastos, type GastoDelDia } from './gastos';
import type { MedioLeido } from './medios';
import type { Periodo } from './periodos';
import { resultadoDelPeriodo, resultadoPorMes, type ResultadoDelPeriodo } from './resultado';
import { puntosDeVentas, type VentaDelDia } from './ventas';

// Lo que muestra Balance, armado con lo leído: contesta lo que quiere saber el dueño (Santiago,
// 2026-11-29, pedido 163).

export type LeidoDelBalance = {
  ventas: VentaDelDia[];
  gastos: GastoDelDia[];
  /** Ventas y gastos de los últimos seis meses, para Mes a mes. */
  tendencia: { ventas: VentaDelDia[]; gastos: GastoDelDia[] };
  cierres: CierreDelReporte[];
  medios: MedioLeido[];
  turnosSinCierre: number;
  /** Lo por pagar y los próximos pagos de los fijos, como en Próximos pagos de Gastos. */
  porPagar: { fecha: string; montoCentavos: number }[];
  /** Los gastos sin clasificar, de cualquier fecha. */
  sinClasificar: { fecha: string }[];
};

/** Vendiste, en efectivo, gastaste, te quedó y de cada $100 vendidos cuánto quedó. */
function cuentaDe(resultado: ResultadoDelPeriodo, medios: MedioLeido[]) {
  const teQuedo = resultado.resultadoCentavos;
  return {
    vendidoCentavos: resultado.ventasCentavos,
    efectivoCentavos: medios.find((m) => m.medio === 'efectivo')?.monto_centavos ?? 0,
    gastadoCentavos: resultado.gastosCentavos,
    teQuedoCentavos: teQuedo,
    deCada100: teQuedo === null ? null : deCada100(teQuedo, resultado.ventasCentavos),
  };
}

/** Lo que no se resta de lo que quedó: lo retirado, lo que se debe y lo que faltó en la caja. */
function ademasDe(l: LeidoDelBalance, periodo: Periodo, hoy: string) {
  const caja = cifrasDeCaja(l.cierres);
  return {
    retiradoCentavos: caja.retirosCentavos,
    debes: loQueDebes(l.porPagar, periodo, hoy),
    faltanteCentavos: caja.faltanteCentavos,
    sobranteCentavos: caja.sobranteCentavos,
  };
}

const dentro = (fecha: string, p: Periodo) => fecha >= p.desde && fecha <= p.hasta;

function avisosDe(l: LeidoDelBalance, vencidos: number, periodo: Periodo): AvisoDeConfianza[] {
  return avisosDeConfianza({
    turnosSinCierre: l.turnosSinCierre,
    pagosVencidos: vencidos,
    gastosSinClasificar: l.sinClasificar.filter((g) => dentro(g.fecha, periodo)).length,
  });
}

/** Todo lo que muestra Balance, en el orden en que se lee. */
export function balanceDelDueno(l: LeidoDelBalance, periodo: Periodo, hoy: string) {
  const resultado = resultadoDelPeriodo(l.ventas, l.gastos);
  const ademas = ademasDe(l, periodo, hoy);
  const series = {
    ventas: puntosDeVentas(l.ventas),
    gastos: puntosDeGastos(l.gastos),
    retiros: retirosPorDia(l.cierres),
  };
  return {
    vacio: l.ventas.length === 0 && l.gastos.length === 0,
    cuenta: cuentaDe(resultado, l.medios),
    tramos: enQueSeFue(resultado.categorias, resultado.ventasCentavos, resultado.resultadoCentavos),
    ademas,
    avisos: avisosDe(l, ademas.debes.vencidos, periodo),
    dias: diaPorDia(series, periodo, hoy),
    meses: resultadoPorMes(l.tendencia.ventas, l.tendencia.gastos),
  };
}

export type BalanceDelDueno = ReturnType<typeof balanceDelDueno>;
